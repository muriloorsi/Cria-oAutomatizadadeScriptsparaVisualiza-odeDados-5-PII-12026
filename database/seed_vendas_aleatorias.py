#!/usr/bin/env python3
"""
Insere vendas aleatorias em relatorios_db (Postgres no Docker).
Uso: na pasta database/, com o container no ar:
  python3 seed_vendas_aleatorias.py
  python3 seed_vendas_aleatorias.py 500
"""

from __future__ import annotations

import argparse
import random
from datetime import date, timedelta

from psycopg2.extras import execute_values

from popular_banco import conectar_com_tentativas

METODOS = ("Pix", "Cartao", "Boleto", "Dinheiro")
CANAIS = ("Loja", "E-commerce", "Marketplace", "Televendas")


def carregar_ids(cur, tabela: str) -> list[int]:
    cur.execute(f"SELECT id FROM {tabela} ORDER BY id")
    return [row[0] for row in cur.fetchall()]


def data_aleatoria(inicio: date, fim: date) -> date:
    delta = (fim - inicio).days
    return inicio + timedelta(days=random.randint(0, max(delta, 0)))


def montar_linhas(
    produtos: list[int],
    clientes: list[int],
    vendedores: list[int],
    campanhas: list[tuple[int, date, date]],
    n: int,
) -> list[tuple]:
    hoje = date.today()
    inicio_geral = date(2024, 1, 1)
    fim_geral = min(hoje, date(2026, 12, 31))

    rows: list[tuple] = []
    for _ in range(n):
        id_produto = random.choice(produtos)
        id_cliente = random.choice(clientes)
        id_vendedor = random.choice(vendedores)

        id_campanha = None
        data_venda = data_aleatoria(inicio_geral, fim_geral)
        if campanhas and random.random() < 0.45:
            cid, c_ini, c_fim = random.choice(campanhas)
            d0 = max(c_ini, inicio_geral)
            d1 = min(c_fim, fim_geral)
            if d0 <= d1:
                data_venda = data_aleatoria(d0, d1)
                id_campanha = cid

        quantidade = random.randint(1, 25)
        metodo = random.choice(METODOS)
        canal = random.choice(CANAIS)
        desconto = round(random.uniform(0, 30), 2)
        if id_campanha is not None:
            desconto = min(35.0, round(desconto + random.uniform(0, 10), 2))
        frete = round(random.uniform(0, 45), 2) if random.random() < 0.85 else 0.0

        rows.append(
            (
                id_produto,
                id_cliente,
                id_vendedor,
                id_campanha,
                quantidade,
                data_venda,
                metodo,
                canal,
                desconto,
                frete,
            )
        )
    return rows


def main() -> None:
    parser = argparse.ArgumentParser(description="Popula vendas aleatorias no Postgres.")
    parser.add_argument(
        "quantidade",
        nargs="?",
        type=int,
        default=1000,
        help="Numero de vendas a inserir (padrao: 1000)",
    )
    args = parser.parse_args()
    if args.quantidade < 1:
        raise SystemExit("quantidade deve ser >= 1")

    conn = conectar_com_tentativas()
    try:
        with conn.cursor() as cur:
            produtos = carregar_ids(cur, "produtos")
            clientes = carregar_ids(cur, "clientes")
            vendedores = carregar_ids(cur, "vendedores")
            cur.execute(
                "SELECT id, inicio, fim FROM campanhas ORDER BY id"
            )
            campanhas = [(r[0], r[1], r[2]) for r in cur.fetchall()]

            if not produtos or not clientes or not vendedores:
                raise SystemExit(
                    "E preciso ter ao menos um registro em produtos, clientes e vendedores."
                )

            rows = montar_linhas(produtos, clientes, vendedores, campanhas, args.quantidade)

            execute_values(
                cur,
                """
                INSERT INTO vendas (
                    id_produto,
                    id_cliente,
                    id_vendedor,
                    id_campanha,
                    quantidade,
                    data_venda,
                    metodo_pagamento,
                    canal_venda,
                    desconto_percentual,
                    valor_frete
                ) VALUES %s
                """,
                rows,
            )
        conn.commit()
        print(f"Inseridas {args.quantidade} vendas aleatorias.")
    finally:
        conn.close()


if __name__ == "__main__":
    main()
