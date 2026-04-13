-- 1. Dimensoes auxiliares
CREATE TABLE categorias (
    id SERIAL PRIMARY KEY,
    nome VARCHAR(60) UNIQUE NOT NULL
);

CREATE TABLE fornecedores (
    id SERIAL PRIMARY KEY,
    nome VARCHAR(120) NOT NULL,
    cidade VARCHAR(80),
    prazo_medio_entrega_dias INT
);

CREATE TABLE vendedores (
    id SERIAL PRIMARY KEY,
    nome VARCHAR(100) NOT NULL,
    regiao VARCHAR(50),
    data_admissao DATE
);

CREATE TABLE campanhas (
    id SERIAL PRIMARY KEY,
    nome VARCHAR(120) NOT NULL,
    inicio DATE NOT NULL,
    fim DATE NOT NULL,
    tipo VARCHAR(40)
);

-- 2. Clientes
CREATE TABLE clientes (
    id SERIAL PRIMARY KEY,
    nome VARCHAR(100),
    cidade VARCHAR(50),
    estado CHAR(2),
    tipo VARCHAR(20), -- 'Varejo' ou 'Atacado'
    data_cadastro DATE DEFAULT CURRENT_DATE
);

-- 3. Produtos com mais contexto de negocio
CREATE TABLE produtos (
    id SERIAL PRIMARY KEY,
    nome VARCHAR(100),
    preco_custo DECIMAL(10,2),
    preco_venda DECIMAL(10,2),
    id_categoria INT REFERENCES categorias(id),
    id_fornecedor INT REFERENCES fornecedores(id),
    ativo BOOLEAN DEFAULT TRUE
);

-- 4. Vendas com campos analiticos adicionais
CREATE TABLE vendas (
    id SERIAL PRIMARY KEY,
    id_produto INT REFERENCES produtos(id),
    id_cliente INT REFERENCES clientes(id),
    id_vendedor INT REFERENCES vendedores(id),
    id_campanha INT REFERENCES campanhas(id),
    quantidade INT,
    data_venda DATE,
    metodo_pagamento VARCHAR(20),
    canal_venda VARCHAR(30), -- Loja, E-commerce, Marketplace, Televendas
    desconto_percentual DECIMAL(5,2) DEFAULT 0,
    valor_frete DECIMAL(10,2) DEFAULT 0
);

-- 5. Tabelas adicionais para analises futuras
CREATE TABLE metas_vendedor (
    id SERIAL PRIMARY KEY,
    id_vendedor INT REFERENCES vendedores(id),
    ano INT,
    mes INT,
    meta_faturamento DECIMAL(12,2)
);

CREATE TABLE estoque_movimentacoes (
    id SERIAL PRIMARY KEY,
    id_produto INT REFERENCES produtos(id),
    data_movimento DATE NOT NULL,
    tipo_movimento VARCHAR(20), -- Entrada, Saida, Ajuste
    quantidade INT NOT NULL,
    observacao VARCHAR(200)
);

-- 6. Dados iniciais
INSERT INTO categorias (nome) VALUES
('Perifericos'),
('Monitores'),
('Moveis');

INSERT INTO fornecedores (nome, cidade, prazo_medio_entrega_dias) VALUES
('Tech Supply LTDA', 'Sao Paulo', 7),
('Vision Displays', 'Manaus', 12),
('Confort Moveis', 'Bento Goncalves', 10);

INSERT INTO vendedores (nome, regiao, data_admissao) VALUES
('Ana Lima', 'Sudeste', '2022-03-10'),
('Bruno Alves', 'Sul', '2021-08-02'),
('Carla Mendes', 'Nordeste', '2023-01-15');

INSERT INTO campanhas (nome, inicio, fim, tipo) VALUES
('Volta as Aulas', '2025-01-10', '2025-02-28', 'Sazonal'),
('Semana do Consumidor', '2025-03-10', '2025-03-17', 'Promocional'),
('Black November', '2025-11-01', '2025-11-30', 'Promocional');

INSERT INTO clientes (nome, cidade, estado, tipo, data_cadastro) VALUES
('Joao Silva', 'Sao Paulo', 'SP', 'Varejo', '2024-06-12'),
('Maria Souza', 'Rio de Janeiro', 'RJ', 'Varejo', '2024-09-21'),
('Empresa Tech ABC', 'Curitiba', 'PR', 'Atacado', '2023-11-05');

INSERT INTO produtos (nome, preco_custo, preco_venda, id_categoria, id_fornecedor) VALUES
('Mouse', 30.00, 80.00, 1, 1),
('Monitor', 400.00, 950.00, 2, 2),
('Cadeira', 500.00, 1100.00, 3, 3);

-- Vendas de exemplo (ids de campanha 1..3 na ordem dos INSERTs acima)
INSERT INTO vendas (id_produto, id_cliente, id_vendedor, id_campanha, quantidade, data_venda, metodo_pagamento, canal_venda, desconto_percentual, valor_frete) VALUES
(1, 1, 1, 1, 2, '2025-01-15', 'Pix', 'E-commerce', 5.00, 12.50),
(2, 2, 2, NULL, 1, '2025-02-03', 'Cartao', 'Loja', 0, 0),
(3, 3, 3, 2, 4, '2025-03-12', 'Boleto', 'Marketplace', 10.00, 25.00),
(1, 2, 1, NULL, 1, '2025-06-10', 'Pix', 'Televendas', 8.00, 8.00),
(2, 1, 2, 3, 2, '2025-11-20', 'Cartao', 'E-commerce', 15.00, 18.00),
(3, 3, 3, 3, 1, '2025-11-25', 'Pix', 'Loja', 0, 0);

INSERT INTO metas_vendedor (id_vendedor, ano, mes, meta_faturamento) VALUES
(1, 2026, 1, 90000),
(2, 2026, 1, 80000),
(3, 2026, 1, 70000);

INSERT INTO estoque_movimentacoes (id_produto, data_movimento, tipo_movimento, quantidade, observacao) VALUES
(1, '2025-12-20', 'Entrada', 500, 'Compra de lote trimestral'),
(2, '2025-12-22', 'Entrada', 200, 'Reposicao de monitores'),
(3, '2025-12-21', 'Entrada', 150, 'Novo lote ergonomico');

-- 7. Usuario read-only para API (seguranca)
DO $$
BEGIN
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'api_user') THEN
        CREATE ROLE api_user LOGIN PASSWORD 'senha_segura_trocar';
    END IF;
END
$$;

GRANT CONNECT ON DATABASE relatorios_db TO api_user;
GRANT USAGE ON SCHEMA public TO api_user;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO api_user;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO api_user;