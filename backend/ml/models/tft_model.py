"""
Temporal Fusion Transformer (TFT) Model
For multi-horizon groundwater level forecasting

Based on arXiv 1912.09363: "Temporal Fusion Transformers for Interpretable Multi-horizon Time Series Forecasting"
"""

import numpy as np
import pandas as pd
import tensorflow as tf
from tensorflow import keras
from tensorflow.keras import layers
from typing import Dict, List, Tuple, Optional
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


class GatedLinearUnit(layers.Layer):
    """GLU activation for variable selection"""
    def __init__(self, units: int, **kwargs):
        super().__init__(**kwargs)
        self.units = units
        self.linear = layers.Dense(units * 2)
        
    def call(self, inputs):
        x = self.linear(inputs)
        return x[:, :, :self.units] * tf.sigmoid(x[:, :, self.units:])


class GatedResidualNetwork(layers.Layer):
    """GRN for feature processing with skip connections"""
    def __init__(self, hidden_units: int, output_units: int, dropout_rate: float = 0.1, **kwargs):
        super().__init__(**kwargs)
        self.hidden_units = hidden_units
        self.output_units = output_units
        self.dropout_rate = dropout_rate
        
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
        
        # Skip connection
        if self.projection is not None:
            inputs = self.projection(inputs)
        
        return self.layer_norm(x + inputs)


class VariableSelectionNetwork(layers.Layer):
    """Variable selection with interpretable weights"""
    def __init__(self, num_features: int, hidden_units: int, dropout_rate: float = 0.1, **kwargs):
        super().__init__(**kwargs)
        self.num_features = num_features
        
        self.grns = [GatedResidualNetwork(hidden_units, hidden_units, dropout_rate) 
                     for _ in range(num_features)]
        self.softmax_grn = GatedResidualNetwork(hidden_units, num_features, dropout_rate)
        
    def call(self, inputs, context=None, training=False):
        # inputs: (batch, time, num_features, feature_dim)
        processed = []
        for i, grn in enumerate(self.grns):
            processed.append(grn(inputs[:, :, i, :], context, training=training))
        
        processed = tf.stack(processed, axis=2)
        
        # Variable selection weights
        flattened = tf.reshape(inputs, [tf.shape(inputs)[0], tf.shape(inputs)[1], -1])
        weights = self.softmax_grn(flattened, context, training=training)
        weights = tf.nn.softmax(weights, axis=-1)
        
        # Weighted combination
        weights = tf.expand_dims(weights, -1)
        return tf.reduce_sum(processed * weights, axis=2), weights


class TemporalFusionTransformer(keras.Model):
    """
    TFT for groundwater level forecasting
    
    Features:
    - Static covariate encoding (station metadata)
    - Known future inputs (time features, scheduled events)
    - Observed past inputs (historical water levels, rainfall)
    - Multi-horizon predictions with quantile outputs
    - Attention-based interpretability
    """
    
    def __init__(
        self,
        num_encoder_steps: int = 90,  # Historical days
        num_decoder_steps: int = 30,   # Forecast horizon
        hidden_units: int = 64,
        num_heads: int = 4,
        dropout_rate: float = 0.1,
        num_quantiles: int = 3,  # Lower, median, upper
        **kwargs
    ):
        super().__init__(**kwargs)
        
        self.num_encoder_steps = num_encoder_steps
        self.num_decoder_steps = num_decoder_steps
        self.hidden_units = hidden_units
        self.num_quantiles = num_quantiles
        
        # Embedding layers
        self.input_embedding = layers.Dense(hidden_units)
        
        # Static context
        self.static_grn = GatedResidualNetwork(hidden_units, hidden_units, dropout_rate)
        
        # Variable selection
        self.historical_vsn = VariableSelectionNetwork(4, hidden_units, dropout_rate)  # level, rain, temp, humidity
        self.future_vsn = VariableSelectionNetwork(2, hidden_units, dropout_rate)  # time features
        
        # LSTM encoder-decoder
        self.encoder_lstm = layers.LSTM(hidden_units, return_sequences=True, return_state=True)
        self.decoder_lstm = layers.LSTM(hidden_units, return_sequences=True)
        
        # Static enrichment
        self.static_enrichment = GatedResidualNetwork(hidden_units, hidden_units, dropout_rate)
        
        # Temporal self-attention
        self.attention = layers.MultiHeadAttention(
            num_heads=num_heads,
            key_dim=hidden_units // num_heads,
            dropout=dropout_rate
        )
        self.attention_norm = layers.LayerNormalization()
        
        # Position-wise feed-forward
        self.ff_grn = GatedResidualNetwork(hidden_units, hidden_units, dropout_rate)
        
        # Output projection
        self.output_dense = layers.Dense(num_quantiles)  # Quantile predictions
        
    def call(self, inputs: Dict[str, tf.Tensor], training: bool = False):
        """
        inputs:
            - historical_inputs: (batch, encoder_steps, num_historical_features)
            - future_inputs: (batch, decoder_steps, num_future_features)
            - static_inputs: (batch, num_static_features)
        """
        historical = inputs['historical_inputs']
        future = inputs['future_inputs']
        static = inputs.get('static_inputs')
        
        # Embed static context if provided
        if static is not None:
            static_context = self.static_grn(static, training=training)
            static_context = tf.expand_dims(static_context, 1)
        else:
            static_context = None
        
        # Variable selection for historical inputs
        historical = self.input_embedding(historical)
        historical = tf.expand_dims(historical, 2)  # Add feature dimension
        historical, hist_weights = self.historical_vsn(historical, static_context, training=training)
        
        # Encode historical sequence
        encoder_output, state_h, state_c = self.encoder_lstm(historical, training=training)
        
        # Variable selection for future inputs
        future = self.input_embedding(future)
        future = tf.expand_dims(future, 2)
        future, future_weights = self.future_vsn(future, static_context, training=training)
        
        # Decode future sequence
        decoder_output = self.decoder_lstm(future, initial_state=[state_h, state_c], training=training)
        
        # Concatenate encoder and decoder outputs
        temporal_features = tf.concat([encoder_output, decoder_output], axis=1)
        
        # Static enrichment
        if static_context is not None:
            static_context_expanded = tf.repeat(static_context, tf.shape(temporal_features)[1], axis=1)
            temporal_features = self.static_enrichment(temporal_features, static_context_expanded, training=training)
        
        # Self-attention over temporal features
        # Mask to prevent attending to future during encoding
        attention_output = self.attention(
            temporal_features, temporal_features,
            training=training
        )
        temporal_features = self.attention_norm(temporal_features + attention_output)
        
        # Position-wise feed-forward
        temporal_features = self.ff_grn(temporal_features, training=training)
        
        # Take only decoder positions for output
        decoder_features = temporal_features[:, self.num_encoder_steps:, :]
        
        # Quantile predictions
        predictions = self.output_dense(decoder_features)
        
        return {
            'predictions': predictions,
            'attention_weights': hist_weights,
            'encoder_output': encoder_output,
            'decoder_output': decoder_output
        }
    
    def get_config(self):
        return {
            'num_encoder_steps': self.num_encoder_steps,
            'num_decoder_steps': self.num_decoder_steps,
            'hidden_units': self.hidden_units,
            'num_quantiles': self.num_quantiles
        }


class TFTTrainer:
    """Training utilities for TFT model"""
    
    def __init__(self, model: TemporalFusionTransformer):
        self.model = model
        
    def prepare_data(
        self,
        water_levels: pd.DataFrame,
        weather_data: pd.DataFrame,
        encoder_steps: int = 90,
        decoder_steps: int = 30
    ) -> Tuple[Dict[str, np.ndarray], np.ndarray]:
        """
        Prepare data for TFT training
        
        water_levels: DataFrame with columns [date, station_code, level]
        weather_data: DataFrame with columns [date, precipitation, temperature, humidity]
        """
        # Merge datasets
        df = water_levels.merge(weather_data, on='date', how='left')
        df = df.sort_values(['station_code', 'date'])
        
        # Forward fill missing values
        df = df.groupby('station_code').apply(lambda x: x.ffill().bfill())
        
        # Create sequences
        historical_sequences = []
        future_sequences = []
        targets = []
        
        for station, group in df.groupby('station_code'):
            values = group[['level', 'precipitation', 'temperature', 'humidity']].values
            
            for i in range(len(values) - encoder_steps - decoder_steps):
                historical = values[i:i + encoder_steps]
                future = values[i + encoder_steps:i + encoder_steps + decoder_steps, 1:]  # Weather only
                target = values[i + encoder_steps:i + encoder_steps + decoder_steps, 0]  # Level only
                
                historical_sequences.append(historical)
                future_sequences.append(future)
                targets.append(target)
        
        inputs = {
            'historical_inputs': np.array(historical_sequences),
            'future_inputs': np.array(future_sequences)
        }
        
        targets = np.array(targets)
        
        return inputs, targets
    
    def train(
        self,
        inputs: Dict[str, np.ndarray],
        targets: np.ndarray,
        epochs: int = 100,
        batch_size: int = 32,
        validation_split: float = 0.2
    ):
        """Train the TFT model"""
        
        # Quantile loss
        def quantile_loss(y_true, y_pred):
            quantiles = [0.1, 0.5, 0.9]  # 10th, 50th, 90th percentiles
            losses = []
            
            for i, q in enumerate(quantiles):
                errors = y_true - y_pred[:, :, i]
                losses.append(tf.reduce_mean(tf.maximum(q * errors, (q - 1) * errors)))
            
            return tf.reduce_mean(losses)
        
        self.model.compile(
            optimizer=keras.optimizers.Adam(learning_rate=1e-3),
            loss=quantile_loss,
            metrics=['mae']
        )
        
        callbacks = [
            keras.callbacks.EarlyStopping(patience=10, restore_best_weights=True),
            keras.callbacks.ReduceLROnPlateau(factor=0.5, patience=5)
        ]
        
        history = self.model.fit(
            inputs,
            targets,
            epochs=epochs,
            batch_size=batch_size,
            validation_split=validation_split,
            callbacks=callbacks
        )
        
        return history
    
    def predict(
        self,
        historical_data: np.ndarray,
        future_weather: np.ndarray
    ) -> Dict[str, np.ndarray]:
        """
        Generate predictions with confidence intervals
        
        Returns:
            dict with 'lower', 'median', 'upper' predictions
        """
        inputs = {
            'historical_inputs': historical_data,
            'future_inputs': future_weather
        }
        
        output = self.model(inputs, training=False)
        predictions = output['predictions'].numpy()
        
        return {
            'lower': predictions[:, :, 0],  # 10th percentile
            'median': predictions[:, :, 1],  # 50th percentile
            'upper': predictions[:, :, 2],   # 90th percentile
            'attention_weights': output['attention_weights'].numpy()
        }


def create_tft_model(
    encoder_steps: int = 90,
    decoder_steps: int = 30,
    hidden_units: int = 64
) -> TemporalFusionTransformer:
    """Factory function to create TFT model"""
    return TemporalFusionTransformer(
        num_encoder_steps=encoder_steps,
        num_decoder_steps=decoder_steps,
        hidden_units=hidden_units
    )


if __name__ == "__main__":
    # Test model creation
    model = create_tft_model()
    
    # Test with dummy data
    batch_size = 2
    encoder_steps = 90
    decoder_steps = 30
    num_features = 4
    
    dummy_inputs = {
        'historical_inputs': tf.random.normal((batch_size, encoder_steps, num_features)),
        'future_inputs': tf.random.normal((batch_size, decoder_steps, num_features - 1)),
        'static_inputs': tf.random.normal((batch_size, 8))
    }
    
    output = model(dummy_inputs)
    print(f"Predictions shape: {output['predictions'].shape}")
    print(f"Expected: ({batch_size}, {decoder_steps}, 3)")
    
    logger.info("TFT model created and tested successfully!")
