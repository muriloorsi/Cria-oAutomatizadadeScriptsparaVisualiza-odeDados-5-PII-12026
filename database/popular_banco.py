import time

import psycopg2

def conectar_com_tentativas(max_tentativas=10, espera_segundos=1):
    for tentativa in range(1, max_tentativas + 1):
        try:
            return psycopg2.connect(
                host="localhost",
                database="relatorios_db",
                user="admin",
                password="123"
            )
        except psycopg2.OperationalError:
            if tentativa == max_tentativas:
                raise
            print(
                f"Banco ainda nao esta pronto (tentativa {tentativa}/{max_tentativas}). "
                f"Tentando novamente em {espera_segundos}s..."
            )
            time.sleep(espera_segundos)

def listar_vendas(conn, limite=20):
    cur = conn.cursor()
    cur.execute(
        """
        SELECT
            v.id,
            c.nome AS cliente,
            p.nome AS produto,
            v.quantidade,
            v.data_venda,
            v.metodo_pagamento,
            (v.quantidade * p.preco_venda) AS valor_total
        FROM vendas v
        JOIN clientes c ON c.id = v.id_cliente
        JOIN produtos p ON p.id = v.id_produto
        ORDER BY v.data_venda DESC, v.id DESC
        LIMIT %s
        """,
        (limite,),
    )
    vendas = cur.fetchall()
    cur.close()

    if not vendas:
        print("\nNenhuma venda encontrada.")
        return

    print(f"\nUltimas {len(vendas)} vendas:")
    print("-" * 95)
    print(f"{'ID':<4} {'CLIENTE':<22} {'PRODUTO':<12} {'QTD':<5} {'DATA':<12} {'PAGAMENTO':<12} {'VALOR(R$)':>12}")
    print("-" * 95)
    for id_venda, cliente, produto, qtd, data_venda, pagamento, valor_total in vendas:
        print(
            f"{id_venda:<4} {cliente[:22]:<22} {produto[:12]:<12} {qtd:<5} "
            f"{str(data_venda):<12} {pagamento:<12} {valor_total:>12.2f}"
        )


def listar_vendas_de_cliente(conn, termo_nome):
    cur = conn.cursor()
    cur.execute(
        """
        SELECT
            c.nome AS cliente,
            p.nome AS produto,
            v.quantidade,
            v.data_venda,
            v.metodo_pagamento,
            (v.quantidade * p.preco_venda) AS valor_total
        FROM vendas v
        JOIN clientes c ON c.id = v.id_cliente
        JOIN produtos p ON p.id = v.id_produto
        WHERE c.nome ILIKE %s
        ORDER BY v.data_venda DESC, v.id DESC
        """,
        (f"%{termo_nome}%",),
    )
    vendas = cur.fetchall()
    cur.close()

    if not vendas:
        print("\nNenhuma venda encontrada para esse cliente.")
        return

    print(f"\nVendas encontradas para '{termo_nome}':")
    print("-" * 90)
    print(f"{'CLIENTE':<24} {'PRODUTO':<12} {'QTD':<5} {'DATA':<12} {'PAGAMENTO':<12} {'VALOR(R$)':>12}")
    print("-" * 90)
    for cliente, produto, qtd, data_venda, pagamento, valor_total in vendas:
        print(
            f"{cliente[:24]:<24} {produto[:12]:<12} {qtd:<5} "
            f"{str(data_venda):<12} {pagamento:<12} {valor_total:>12.2f}"
        )


def resumo_por_cliente(conn):
    cur = conn.cursor()
    cur.execute(
        """
        SELECT
            c.nome,
            COUNT(v.id) AS total_vendas,
            COALESCE(SUM(v.quantidade), 0) AS total_itens,
            COALESCE(SUM(v.quantidade * p.preco_venda), 0) AS faturamento
        FROM clientes c
        LEFT JOIN vendas v ON v.id_cliente = c.id
        LEFT JOIN produtos p ON p.id = v.id_produto
        GROUP BY c.nome
        ORDER BY faturamento DESC
        """
    )
    dados = cur.fetchall()
    cur.close()

    print("\nResumo por cliente:")
    print("-" * 75)
    print(f"{'CLIENTE':<25} {'VENDAS':<8} {'ITENS':<8} {'FATURAMENTO(R$)':>16}")
    print("-" * 75)
    for nome, total_vendas, total_itens, faturamento in dados:
        print(f"{nome[:25]:<25} {total_vendas:<8} {total_itens:<8} {faturamento:>16.2f}")


def main():
    conn = conectar_com_tentativas()
    try:
        while True:
            print("\n==============================")
            print("CONSULTA DE VENDAS")
            print("1. Ver ultimas vendas")
            print("2. Buscar vendas por cliente")
            print("3. Ver resumo por cliente")
            print("0. Sair")

            opcao = input("\nEscolha uma opcao: ").strip()

            if opcao == "1":
                limite = input("Quantas vendas deseja listar? (padrao 20): ").strip()
                limite = int(limite) if limite.isdigit() and int(limite) > 0 else 20
                listar_vendas(conn, limite)
            elif opcao == "2":
                termo_nome = input("Digite nome (ou parte do nome) do cliente: ").strip()
                if termo_nome:
                    listar_vendas_de_cliente(conn, termo_nome)
                else:
                    print("Nome invalido.")
            elif opcao == "3":
                resumo_por_cliente(conn)
            elif opcao == "0":
                print("Encerrando...")
                break
            else:
                print("Opcao invalida.")
    finally:
        conn.close()


if __name__ == "__main__":
    main()