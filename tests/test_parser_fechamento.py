#!/usr/bin/env python3
"""Testes do esqueleto do parser de fechamentos.

TODOS os exemplos sao SINTETICOS, inventados para exercitar a interface.
Nenhum deles e o formato real de postagem dos supervisores, que ainda
nao foi fornecido.

Uso: python3 -m unittest tests.test_parser_fechamento
     (ou python3 tests/test_parser_fechamento.py)
"""
import pathlib
import sys
import unittest
from datetime import datetime, timezone

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / "hub"))

from parser_fechamento import hash_mensagem, parse_fechamento, parse_numero_ptbr

# Exemplo SINTETICO, nao e o formato real.
FECHAMENTO_SINTETICO = """Painel: 3
Data: 31/12/2026
Turno: A
Meta: 12.500
Realizado: 11.980,50
Kg: 1.234,56
Obs: parada curta"""


class TestNumeroPtBr(unittest.TestCase):
    def test_milhar_e_decimal(self):
        self.assertEqual(parse_numero_ptbr("1.234,56"), 1234.56)

    def test_inteiro_com_milhar(self):
        self.assertEqual(parse_numero_ptbr("12.500"), 12500.0)

    def test_decimal_simples(self):
        self.assertEqual(parse_numero_ptbr("98,5"), 98.5)

    def test_inteiro(self):
        self.assertEqual(parse_numero_ptbr("42"), 42.0)

    def test_invalido(self):
        for texto in ("", "abc", "1.23.4", "12,34,56", "1,234.56"):
            with self.assertRaises(ValueError, msg=texto):
                parse_numero_ptbr(texto)


class TestParseFechamento(unittest.TestCase):
    def test_exemplo_sintetico_completo(self):
        resultado = parse_fechamento(FECHAMENTO_SINTETICO)
        self.assertTrue(resultado.ok, resultado.erros)
        self.assertEqual(resultado.campos["painel"], 3)
        self.assertEqual(resultado.campos["data"], "2026-12-31")
        self.assertEqual(resultado.campos["meta"], 12500.0)
        self.assertEqual(resultado.campos["realizado"], 11980.50)
        self.assertEqual(resultado.campos["kg"], 1234.56)

    def test_incompleto_rejeita_sem_chutar(self):
        resultado = parse_fechamento("Painel: 3\nData: 31/12/2026\nMeta: 100")
        self.assertFalse(resultado.ok)
        self.assertIn("campo obrigatorio ausente: realizado", resultado.erros)
        self.assertNotIn("realizado", resultado.campos)

    def test_mensagem_cortada_rejeita(self):
        resultado = parse_fechamento(FECHAMENTO_SINTETICO + "…")
        self.assertFalse(resultado.ok)
        self.assertTrue(any("cortada" in e for e in resultado.erros))

    def test_numero_ilegivel_rejeita(self):
        texto = FECHAMENTO_SINTETICO.replace("11.980,50", "onze mil")
        resultado = parse_fechamento(texto)
        self.assertFalse(resultado.ok)
        self.assertNotIn("realizado", resultado.campos)

    def test_vazia_rejeita(self):
        self.assertFalse(parse_fechamento("").ok)
        self.assertFalse(parse_fechamento("   \n ").ok)


class TestHashDedupe(unittest.TestCase):
    def test_mesma_mensagem_mesmo_hash(self):
        hora = datetime(2026, 12, 31, 18, 5, tzinfo=timezone.utc)
        a = hash_mensagem("Grupo Exemplo", "Supervisor A", hora, FECHAMENTO_SINTETICO)
        b = hash_mensagem("grupo  exemplo", "supervisor a", hora, FECHAMENTO_SINTETICO)
        self.assertEqual(a, b)

    def test_texto_diferente_hash_diferente(self):
        hora = datetime(2026, 12, 31, 18, 5, tzinfo=timezone.utc)
        a = hash_mensagem("Grupo Exemplo", "Supervisor A", hora, FECHAMENTO_SINTETICO)
        b = hash_mensagem("Grupo Exemplo", "Supervisor A", hora,
                          FECHAMENTO_SINTETICO.replace("11.980,50", "11.900,00"))
        self.assertNotEqual(a, b)


if __name__ == "__main__":
    unittest.main()
