-- Expansao de schema para aumentar complexidade analitica

CREATE TABLE IF NOT EXISTS categorias (
    id SERIAL PRIMARY KEY,
    nome VARCHAR(60) UNIQUE NOT NULL
);

CREATE TABLE IF NOT EXISTS fornecedores (
    id SERIAL PRIMARY KEY,
    nome VARCHAR(120) NOT NULL,
    cidade VARCHAR(80),
    prazo_medio_entrega_dias INT
);

CREATE TABLE IF NOT EXISTS vendedores (
    id SERIAL PRIMARY KEY,
    nome VARCHAR(100) NOT NULL,
    regiao VARCHAR(50),
    data_admissao DATE
);

CREATE TABLE IF NOT EXISTS campanhas (
    id SERIAL PRIMARY KEY,
    nome VARCHAR(120) NOT NULL,
    inicio DATE NOT NULL,
    fim DATE NOT NULL,
    tipo VARCHAR(40)
);

ALTER TABLE clientes
    ADD COLUMN IF NOT EXISTS estado CHAR(2),
    ADD COLUMN IF NOT EXISTS data_cadastro DATE DEFAULT CURRENT_DATE;

ALTER TABLE produtos
    ADD COLUMN IF NOT EXISTS id_categoria INT REFERENCES categorias(id),
    ADD COLUMN IF NOT EXISTS id_fornecedor INT REFERENCES fornecedores(id),
    ADD COLUMN IF NOT EXISTS ativo BOOLEAN DEFAULT TRUE;

ALTER TABLE vendas
    ADD COLUMN IF NOT EXISTS id_vendedor INT REFERENCES vendedores(id),
    ADD COLUMN IF NOT EXISTS id_campanha INT REFERENCES campanhas(id),
    ADD COLUMN IF NOT EXISTS canal_venda VARCHAR(30),
    ADD COLUMN IF NOT EXISTS desconto_percentual DECIMAL(5,2) DEFAULT 0,
    ADD COLUMN IF NOT EXISTS valor_frete DECIMAL(10,2) DEFAULT 0;

CREATE TABLE IF NOT EXISTS metas_vendedor (
    id SERIAL PRIMARY KEY,
    id_vendedor INT REFERENCES vendedores(id),
    ano INT,
    mes INT,
    meta_faturamento DECIMAL(12,2)
);

CREATE TABLE IF NOT EXISTS estoque_movimentacoes (
    id SERIAL PRIMARY KEY,
    id_produto INT REFERENCES produtos(id),
    data_movimento DATE NOT NULL,
    tipo_movimento VARCHAR(20),
    quantidade INT NOT NULL,
    observacao VARCHAR(200)
);

INSERT INTO categorias (nome)
SELECT nome
FROM (VALUES ('Perifericos'), ('Monitores'), ('Moveis')) AS t(nome)
ON CONFLICT (nome) DO NOTHING;

INSERT INTO fornecedores (nome, cidade, prazo_medio_entrega_dias)
SELECT nome, cidade, prazo
FROM (
    VALUES
        ('Tech Supply LTDA', 'Sao Paulo', 7),
        ('Vision Displays', 'Manaus', 12),
        ('Confort Moveis', 'Bento Goncalves', 10)
) AS t(nome, cidade, prazo)
WHERE NOT EXISTS (
    SELECT 1 FROM fornecedores f WHERE f.nome = t.nome
);

INSERT INTO vendedores (nome, regiao, data_admissao)
SELECT nome, regiao, admissao
FROM (
    VALUES
        ('Ana Lima', 'Sudeste', DATE '2022-03-10'),
        ('Bruno Alves', 'Sul', DATE '2021-08-02'),
        ('Carla Mendes', 'Nordeste', DATE '2023-01-15')
) AS t(nome, regiao, admissao)
WHERE NOT EXISTS (
    SELECT 1 FROM vendedores v WHERE v.nome = t.nome
);

INSERT INTO campanhas (nome, inicio, fim, tipo)
SELECT nome, inicio, fim, tipo
FROM (
    VALUES
        ('Volta as Aulas', DATE '2025-01-10', DATE '2025-02-28', 'Sazonal'),
        ('Semana do Consumidor', DATE '2025-03-10', DATE '2025-03-17', 'Promocional'),
        ('Black November', DATE '2025-11-01', DATE '2025-11-30', 'Promocional')
) AS t(nome, inicio, fim, tipo)
WHERE NOT EXISTS (
    SELECT 1 FROM campanhas c WHERE c.nome = t.nome
);

-- Completa atributos de produtos existentes
UPDATE produtos
SET id_categoria = COALESCE(id_categoria, CASE id
    WHEN 1 THEN (SELECT id FROM categorias WHERE nome = 'Perifericos' LIMIT 1)
    WHEN 2 THEN (SELECT id FROM categorias WHERE nome = 'Monitores' LIMIT 1)
    WHEN 3 THEN (SELECT id FROM categorias WHERE nome = 'Moveis' LIMIT 1)
END),
id_fornecedor = COALESCE(id_fornecedor, CASE id
    WHEN 1 THEN (SELECT id FROM fornecedores WHERE nome = 'Tech Supply LTDA' LIMIT 1)
    WHEN 2 THEN (SELECT id FROM fornecedores WHERE nome = 'Vision Displays' LIMIT 1)
    WHEN 3 THEN (SELECT id FROM fornecedores WHERE nome = 'Confort Moveis' LIMIT 1)
END),
ativo = COALESCE(ativo, TRUE);

-- Completa atributos de clientes existentes
UPDATE clientes
SET estado = COALESCE(estado, CASE
    WHEN cidade ILIKE '%Sao Paulo%' THEN 'SP'
    WHEN cidade ILIKE '%Rio de Janeiro%' THEN 'RJ'
    WHEN cidade ILIKE '%Curitiba%' THEN 'PR'
    ELSE 'NA'
END),
data_cadastro = COALESCE(data_cadastro, CURRENT_DATE - ((id * 40) % 500));

-- Enriquece vendas existentes com vendedor/campanha/canal/desconto/frete
UPDATE vendas
SET
    id_vendedor = COALESCE(id_vendedor, ((id % 3) + 1)),
    id_campanha = COALESCE(id_campanha, CASE
        WHEN data_venda BETWEEN DATE '2025-01-10' AND DATE '2025-02-28' THEN (SELECT id FROM campanhas WHERE nome = 'Volta as Aulas' LIMIT 1)
        WHEN data_venda BETWEEN DATE '2025-03-10' AND DATE '2025-03-17' THEN (SELECT id FROM campanhas WHERE nome = 'Semana do Consumidor' LIMIT 1)
        WHEN data_venda BETWEEN DATE '2025-11-01' AND DATE '2025-11-30' THEN (SELECT id FROM campanhas WHERE nome = 'Black November' LIMIT 1)
        ELSE NULL
    END),
    canal_venda = COALESCE(canal_venda, (ARRAY['Loja', 'E-commerce', 'Marketplace', 'Televendas'])[((id % 4) + 1)]),
    desconto_percentual = COALESCE(desconto_percentual, ((id % 15)::DECIMAL / 2)),
    valor_frete = COALESCE(valor_frete, ((id % 20) * 2.5)::DECIMAL(10,2));

INSERT INTO metas_vendedor (id_vendedor, ano, mes, meta_faturamento)
SELECT v.id, 2026, 1, CASE v.id WHEN 1 THEN 90000 WHEN 2 THEN 80000 ELSE 70000 END
FROM vendedores v
WHERE NOT EXISTS (
    SELECT 1 FROM metas_vendedor m WHERE m.id_vendedor = v.id AND m.ano = 2026 AND m.mes = 1
);

INSERT INTO estoque_movimentacoes (id_produto, data_movimento, tipo_movimento, quantidade, observacao)
SELECT p.id, CURRENT_DATE - 30, 'Entrada', 100 + (p.id * 20), 'Carga inicial de complexidade'
FROM produtos p
WHERE NOT EXISTS (
    SELECT 1 FROM estoque_movimentacoes em WHERE em.id_produto = p.id
);
