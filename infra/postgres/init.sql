-- Nexora AI: First-time PostgreSQL initialization script
-- Automatically enable the pgvector extension so vector embeddings can be stored.
CREATE EXTENSION IF NOT EXISTS vector;
