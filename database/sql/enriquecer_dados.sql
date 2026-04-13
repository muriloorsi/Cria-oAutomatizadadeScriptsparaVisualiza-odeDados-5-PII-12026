-- Enriquece dados de vendas para cenarios analiticos

-- 1) Preencher desconto e frete com valores realistas
UPDATE vendas
SET
    desconto_percentual = ROUND((RANDOM() * 20)::numeric, 2),   -- 0 a 20%
    valor_frete = ROUND((RANDOM() * 35 + 5)::numeric, 2);       -- R$ 5 a R$ 40

-- 2) Associar campanhas de forma probabilistica (nem toda venda vem de campanha)
UPDATE vendas
SET id_campanha = CASE
    WHEN RANDOM() < 0.35 THEN (SELECT id FROM campanhas ORDER BY RANDOM() LIMIT 1)
    ELSE NULL
END;

-- 3) Ajustar canal com distribuicao mais natural
UPDATE vendas
SET canal_venda = CASE
    WHEN RANDOM() < 0.45 THEN 'E-commerce'
    WHEN RANDOM() < 0.70 THEN 'Loja'
    WHEN RANDOM() < 0.90 THEN 'Marketplace'
    ELSE 'Televendas'
END;

-- 4) Distribuir vendedores de forma aleatoria
UPDATE vendas
SET id_vendedor = (SELECT id FROM vendedores ORDER BY RANDOM() LIMIT 1);

-- 5) Vendas com campanha tendem a ter mais desconto
UPDATE vendas
SET desconto_percentual = ROUND((desconto_percentual + (RANDOM() * 10 + 5))::numeric, 2)
WHERE id_campanha IS NOT NULL;

-- 6) Limite de sanidade para desconto maximo
UPDATE vendas
SET desconto_percentual = LEAST(desconto_percentual, 35.00);
