"""
Temporal Fusion Transformer (TFT) Model
For multi-horizon groundwater level forecasting

Matches architecture used in train_tft.py
"""

import tensorflow as tf
from tensorflow import keras
from tensorflow.keras import layers
from typing import Dict, List, Tuple, Optional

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
    
    def get_config(self):
        return {
            'num_encoder_steps': self.num_encoder_steps,
            'num_decoder_steps': self.num_decoder_steps,
            'hidden_units': self.hidden_units,
            'num_quantiles': self.num_quantiles
        }


class TFTTrainer:
    """Wrapper for prediction compatibility"""
    def __init__(self, model):
        self.model = model
        
    def predict(self, historical_input, future_input, static_input=None):
        if static_input is None:
            # Default static input if missing (batch, 4)
            batch_size = tf.shape(historical_input)[0]
            static_input = tf.zeros((batch_size, 4))
            
        inputs = {
            'historical': historical_input,
            'future': future_input,
            'static': static_input
        }
        
        predictions = self.model(inputs, training=False)
        predictions = predictions.numpy()
        
        return {
            'lower': predictions[:, :, 0],
            'median': predictions[:, :, 1],
            'upper': predictions[:, :, 2]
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
