-- Custom SQL migration file, put your code below! --
-- A imagem pgvector do compose traz os arquivos da extensão, mas o tipo `vector`
-- só existe depois deste CREATE. No Cloud SQL a extensão já foi habilitada no Bloco A;
-- IF NOT EXISTS torna a migration reproduzível nos dois bancos.
CREATE EXTENSION IF NOT EXISTS vector;
