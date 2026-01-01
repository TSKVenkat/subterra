#!/usr/bin/env python3
"""
TFT Training Script for Groundwater Level Forecasting
Uses prepared data from tft_groundwater_india.csv
"""

import os
import numpy as np
import pandas as pd
import tensorflow as tf
from tensorflow import keras
from tensorflow.keras import layers
from sklearn.model_selection import train_test_split
from datetime import datetime
import json
import warnings
warnings.filterwarnings('ignore')

# Configuration
DATA_FILE = "./tft_groundwater_india.csv"
CHECKPOINT_DIR = "./checkpoints"
ENCODER_STEPS = 90  # 90 days history
DECODER_STEPS = 30  # 30 days forecast
HIDDEN_UNITS = 64
BATCH_SIZE = 64
EPOCHS = 50
LEARNING_RATE = 1e-3


# ============================================================================
# TFT Model Components (copied from tft_model.py for standalone training)
# ============================================================================

class GatedLinearUnit(layers.Layer):
    def __init__(self, units: int, **kwargs):
        super().__init__(**kwargs)
        self.units = units
        self.linear = layers.Dense(units * 2)
        
    def call(self, inputs):
        x = self.linear(inputs)
        return x[:, :, :self.units] * tf.sigmoid(x[:, :, self.units:])


class GatedResidualNetwork(layers.Layer):
    def __init__(self, hidden_units: int, output_units: int, dropout_rate: float = 0.1, **kwargs):
        super().__init__(**kwargs)
        self.hidden_units = hidden_units
        self.output_units = output_units
        
        self.dense1 = layers.Dense(hidden_units, activation='elu')
        self.dense2 = layers.Dense(hidden_units)
        self.glu = GatedLinearUnit(output_units)
        self.dropout = layers.Dropout(dropout_rate)
        self.layer_norm = layers.LayerNormalization()
        self.projection = layers.Dense(output_units) if hidden_units != output_units else None
        
    def call(self, inputs, context=None, training=False):
        x = self.dense1(inputs)
        if context is not None:
            x = x + self.dense1(context)
        x = self.dense2(x)
        x = self.dropout(x, training=training)
        x = self.glu(x)
        
        if self.projection is not None:
            inputs = self.projection(inputs)
        
        return self.layer_norm(x + inputs)


class TemporalFusionTransformer(keras.Model):
    def __init__(
        self,
        num_encoder_steps: int = 90,
        num_decoder_steps: int = 30,
        hidden_units: int = 64,
        num_heads: int = 4,
        dropout_rate: float = 0.1,
        num_quantiles: int = 3,
        num_static_features: int = 4,
        **kwargs
    ):
        super().__init__(**kwargs)
        
        self.num_encoder_steps = num_encoder_steps
        self.num_decoder_steps = num_decoder_steps
        self.hidden_units = hidden_units
        self.num_quantiles = num_quantiles
        
        # Input embeddings
        self.historical_embedding = layers.Dense(hidden_units)
        self.future_embedding = layers.Dense(hidden_units)
        self.static_embedding = layers.Dense(hidden_units)
        
        # Static context
        self.static_grn = GatedResidualNetwork(hidden_units, hidden_units, dropout_rate)
        
        # LSTM encoder-decoder
        self.encoder_lstm = layers.LSTM(hidden_units, return_sequences=True, return_state=True)
        self.decoder_lstm = layers.LSTM(hidden_units, return_sequences=True)
        
        # Static enrichment
        self.static_enrichment = GatedResidualNetwork(hidden_units, hidden_units, dropout_rate)
        
        # Self-attention
        self.attention = layers.MultiHeadAttention(
            num_heads=num_heads,
            key_dim=hidden_units // num_heads,
            dropout=dropout_rate
        )
        self.attention_norm = layers.LayerNormalization()
        
        # Feed-forward
        self.ff_grn = GatedResidualNetwork(hidden_units, hidden_units, dropout_rate)
        
        # Output
        self.output_dense = layers.Dense(num_quantiles)
        
    def call(self, inputs, training=False):
        historical = inputs['historical']  # (batch, encoder_steps, features)
        future = inputs['future']          # (batch, decoder_steps, features)
        static = inputs['static']          # (batch, static_features)
        
        # Embed inputs
        historical = self.historical_embedding(historical)
        future = self.future_embedding(future)
        static = self.static_embedding(static)
        
        # Static context
        static_context = self.static_grn(tf.expand_dims(static, 1), training=training)
        
        # Encode historical
        encoder_output, state_h, state_c = self.encoder_lstm(historical, training=training)
        
        # Decode future
        decoder_output = self.decoder_lstm(future, initial_state=[state_h, state_c], training=training)
        
        # Concatenate temporal features
        temporal_features = tf.concat([encoder_output, decoder_output], axis=1)
        
        # Static enrichment
        static_expanded = tf.repeat(static_context, tf.shape(temporal_features)[1], axis=1)
        temporal_features = self.static_enrichment(temporal_features, static_expanded, training=training)
        
        # Self-attention
        attention_output = self.attention(temporal_features, temporal_features, training=training)
        temporal_features = self.attention_norm(temporal_features + attention_output)
        
        # Feed-forward
        temporal_features = self.ff_grn(temporal_features, training=training)
        
        # Take decoder positions only
        decoder_features = temporal_features[:, self.num_encoder_steps:, :]
        
        # Quantile predictions
        predictions = self.output_dense(decoder_features)
        
        return predictions


# ============================================================================
# Data Preparation
# ============================================================================

def load_and_prepare_data(filepath, encoder_steps, decoder_steps):
    """Load CSV and create training sequences."""
    print(f"Loading data from {filepath}...")
    df = pd.read_csv(filepath)
    
    print(f"Loaded {len(df):,} rows, {df['station_id'].nunique()} stations")
    
    # Features
    temporal_features = ['target', 'rainfall', 't2m', 't2m_max', 't2m_min', 'month']
    static_features = ['latitude', 'longitude', 'wellDepth', 'wellAquiferType_encoded']
    
    # Fill missing values
    for col in temporal_features + static_features:
        if col in df.columns:
            df[col] = df[col].fillna(df[col].median())
    
    # Normalize features and save statistics
    normalization_stats = {}
    for col in temporal_features:
        if col in df.columns:
            mean = df[col].mean()
            std = df[col].std() + 1e-8
            df[f'{col}_norm'] = (df[col] - mean) / std
            normalization_stats[col] = {'mean': float(mean), 'std': float(std)}
    
    # Save normalization stats for denormalization during inference
    stats_path = './checkpoints/normalization_stats.json'
    os.makedirs('./checkpoints', exist_ok=True)
    with open(stats_path, 'w') as f:
        json.dump(normalization_stats, f, indent=2)
    print(f"Saved normalization stats to {stats_path}")
    
    # Create sequences per station
    print("Creating sequences...")
    historical_list = []
    future_list = []
    static_list = []
    target_list = []
    
    total_length = encoder_steps + decoder_steps
    
    for station_id, group in df.groupby('station_id'):
        group = group.sort_values('time_idx').reset_index(drop=True)
        
        if len(group) < total_length + 1:
            continue
        
        # Extract normalized features
        temporal_cols = [f'{c}_norm' for c in temporal_features if f'{c}_norm' in group.columns]
        temporal_data = group[temporal_cols].values
        
        # Static features (same for all timesteps)
        static_cols = [c for c in static_features if c in group.columns]
        static_data = group[static_cols].iloc[0].values
        
        # Create sliding windows
        for i in range(0, len(group) - total_length, 7):  # Step by 7 days to reduce overlap
            # Historical: all features
            hist = temporal_data[i:i + encoder_steps]
            
            # Future: weather features only (no target)
            fut = temporal_data[i + encoder_steps:i + total_length, 1:]  # Skip target
            
            # Target: groundwater levels
            tgt = temporal_data[i + encoder_steps:i + total_length, 0]  # Target only
            
            historical_list.append(hist)
            future_list.append(fut)
            static_list.append(static_data)
            target_list.append(tgt)
    
    print(f"Created {len(historical_list):,} sequences")
    
    X = {
        'historical': np.array(historical_list, dtype=np.float32),
        'future': np.array(future_list, dtype=np.float32),
        'static': np.array(static_list, dtype=np.float32)
    }
    y = np.array(target_list, dtype=np.float32)
    
    return X, y


def quantile_loss(y_true, y_pred):
    """Quantile loss for 10th, 50th, 90th percentiles."""
    quantiles = [0.1, 0.5, 0.9]
    losses = []
    
    for i, q in enumerate(quantiles):
        errors = y_true - y_pred[:, :, i]
        losses.append(tf.reduce_mean(tf.maximum(q * errors, (q - 1) * errors)))
    
    return tf.reduce_mean(losses)


# ============================================================================
# Training
# ============================================================================

def main():
    print("=" * 60)
    print("TFT Training Pipeline")
    print("=" * 60)
    print(f"Started at: {datetime.now()}")
    
    # Create checkpoint directory
    os.makedirs(CHECKPOINT_DIR, exist_ok=True)
    
    # Load and prepare data
    X, y = load_and_prepare_data(DATA_FILE, ENCODER_STEPS, DECODER_STEPS)
    
    print(f"\nData shapes:")
    print(f"  Historical: {X['historical'].shape}")
    print(f"  Future: {X['future'].shape}")
    print(f"  Static: {X['static'].shape}")
    print(f"  Target: {y.shape}")
    
    # Train/test split (by index to keep temporal order)
    n_samples = len(y)
    train_idx = int(0.8 * n_samples)
    
    X_train = {k: v[:train_idx] for k, v in X.items()}
    X_val = {k: v[train_idx:] for k, v in X.items()}
    y_train = y[:train_idx]
    y_val = y[train_idx:]
    
    print(f"\nTrain samples: {len(y_train):,}")
    print(f"Val samples: {len(y_val):,}")
    
    # Create model
    print("\nCreating TFT model...")
    model = TemporalFusionTransformer(
        num_encoder_steps=ENCODER_STEPS,
        num_decoder_steps=DECODER_STEPS,
        hidden_units=HIDDEN_UNITS,
        num_static_features=X['static'].shape[1]
    )
    
    # Compile
    # Custom MAE metric for median prediction
    def quantile_mae(y_true, y_pred):
        # y_pred shape: (batch, steps, 3) -> 0:10th, 1:50th, 2:90th
        # y_true shape: (batch, steps)
        return tf.reduce_mean(tf.abs(y_true - y_pred[:, :, 1]))

    model.compile(
        optimizer=keras.optimizers.Adam(learning_rate=1e-3),
        loss=quantile_loss,
        metrics=[quantile_mae]
    )  
    # Callbacks
    callbacks = [
        keras.callbacks.EarlyStopping(
            monitor='val_loss',
            patience=10,
            restore_best_weights=True,
            verbose=1
        ),
        keras.callbacks.ReduceLROnPlateau(
            monitor='val_loss',
            factor=0.5,
            patience=5,
            min_lr=1e-6,
            verbose=1
        ),
        keras.callbacks.ModelCheckpoint(
            filepath=os.path.join(CHECKPOINT_DIR, 'tft_best.keras'),
            monitor='val_loss',
            save_best_only=True,
            verbose=1
        )
    ]
    
    # Train
    print("\n" + "=" * 60)
    print("Starting training...")
    print("=" * 60)
    
    history = model.fit(
        X_train,
        y_train,
        epochs=EPOCHS,
        batch_size=BATCH_SIZE,
        validation_data=(X_val, y_val),
        callbacks=callbacks,
        verbose=1
    )
    
    # Save final model
    model.save(os.path.join(CHECKPOINT_DIR, 'tft_final.keras'))
    print(f"\nModel saved to {CHECKPOINT_DIR}/tft_final.keras")
    
    # Save training history
    history_dict = {k: [float(v) for v in vals] for k, vals in history.history.items()}
    with open(os.path.join(CHECKPOINT_DIR, 'training_history.json'), 'w') as f:
        json.dump(history_dict, f, indent=2)
    
    # Print final stats
    print("\n" + "=" * 60)
    print("TRAINING COMPLETE")
    print("=" * 60)
    print(f"Best val_loss: {min(history.history['val_loss']):.4f}")
    print(f"Best val_mae: {min(history.history['val_quantile_mae']):.4f}")
    print(f"Finished at: {datetime.now()}")


if __name__ == "__main__":
    main()
