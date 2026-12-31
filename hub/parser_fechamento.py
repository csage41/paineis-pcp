#!/usr/bin/env python3
"""Esqueleto do parser de fechamentos do hub de WhatsApp.

AVISO: ainda nao temos um exemplo real do formato de postagem dos
supervisores. Este modulo conhece apenas um formato SINTETICO de
"Chave: valor", criado para exercitar a interface, os numeros pt-BR, o
hash de dedupe e a rejeicao de mensagem incompleta. Ele NAO parseia o
formato real; as regras reais entram quando houver um exemplo.

Interface estavel (independente do formato):
    parse_fechamento(texto) -> ResultadoParse
    hash_mensagem(grupo, autor, mensagem_em, texto) -> str (sha256 hex)
    parse_numero_ptbr(texto) -> float

ResultadoParse.ok indica se todos os campos obrigatorios foram extraidos
e validados. Quando ok e falso, `erros` lista os motivos e `campos` traz
o que deu para extrair, para a caixa de entrada guardar e a conferencia
humana completar. Parser nunca chuta numero faltando.
"""
from __future__ import annotations

import hashlib
import re
import unicodedata
from dataclasses import dataclass, field
from datetime import date, datetime

# Campos obrigatorios do formato sintetico. O formato real pode mudar
# nomes e obrigatoriedade; ajustar aqui quando o exemplo chegar.
CAMPOS_OBRIGATORIOS = ("painel", "data", "meta", "realizado")

# Rotulos aceitos (normalizados, sem acento) -> campo interno.
ROTULOS = {
    "painel": "painel",
    "data": "data",
    "turno": "turno",
    "meta": "meta",
    "realizado": "realizado",
    "kg": "kg",
    "observacao": "observacao",
    "obs": "observacao",
}

_MARCADORES_CORTE = ("…", "...")


@dataclass
class ResultadoParse:
    ok: bool
    campos: dict = field(default_factory=dict)
    erros: list = field(default_factory=list)


def _normalizar(texto: str) -> str:
    texto = unicodedata.normalize("NFKD", texto or "")
    texto = "".join(c for c in texto if not unicodedata.combining(c))
    return re.sub(r"\s+", " ", texto).strip().lower()


def parse_numero_ptbr(texto: str) -> float:
    """Converte numero pt-BR para float.

    Aceita milhar com ponto e decimal com virgula ("1.234,56"), inteiro
    com milhar ("12.500"), decimal simples ("98,5") e inteiro ("42").
    Levanta ValueError para qualquer outra coisa.
    """
    bruto = (texto or "").strip().replace(" ", "")
    if not bruto:
        raise ValueError("numero vazio")
    if not re.fullmatch(r"-?\d{1,3}(\.\d{3})*(,\d+)?|-?\d+(,\d+)?", bruto):
        raise ValueError(f"numero fora do formato pt-BR: {texto!r}")
    return float(bruto.replace(".", "").replace(",", "."))


def hash_mensagem(grupo: str, autor: str, mensagem_em, texto: str) -> str:
    """Hash estavel de dedupe: grupo + autor + hora + texto normalizado.

    `mensagem_em` pode ser datetime ou texto ISO. O mesmo conteudo gera o
    mesmo hash na ponte, no parser e no banco (unique por dono).
    """
    if isinstance(mensagem_em, datetime):
        hora = mensagem_em.isoformat()
    else:
        hora = str(mensagem_em).strip()
    base = "\n".join([
        _normalizar(grupo),
        _normalizar(autor),
        hora,
        _normalizar(texto),
    ])
    return hashlib.sha256(base.encode("utf-8")).hexdigest()


def _parse_data(texto: str) -> date:
    for fmt in ("%d/%m/%Y", "%d/%m/%y", "%Y-%m-%d"):
        try:
            return datetime.strptime(texto.strip(), fmt).date()
        except ValueError:
            continue
    raise ValueError(f"data fora do formato esperado: {texto!r}")


def parse_fechamento(texto: str) -> ResultadoParse:
    """Interpreta uma mensagem de fechamento (formato sintetico).

    Linhas "Chave: valor". Retorna ok=False com erros explicitos quando
    falta campo obrigatorio, o numero nao le, a data nao le ou a mensagem
    parece cortada pela notificacao.
    """
    erros: list = []
    campos: dict = {}
    bruto = (texto or "").strip()

    if not bruto:
        return ResultadoParse(ok=False, erros=["mensagem vazia"])

    if bruto.endswith(_MARCADORES_CORTE):
        erros.append("mensagem possivelmente cortada na notificacao")

    for linha in bruto.splitlines():
        if ":" not in linha:
            continue
        rotulo, valor = linha.split(":", 1)
        campo = ROTULOS.get(_normalizar(rotulo))
        if campo is None:
            continue
        valor = valor.strip()
        if not valor:
            erros.append(f"campo '{campo}' vazio")
            continue
        try:
            if campo == "painel":
                campos[campo] = int(valor)
            elif campo == "data":
                campos[campo] = _parse_data(valor).isoformat()
            elif campo in ("meta", "realizado", "kg"):
                campos[campo] = parse_numero_ptbr(valor)
            else:
                campos[campo] = valor
        except ValueError as exc:
            erros.append(str(exc))

    for obrigatorio in CAMPOS_OBRIGATORIOS:
        if obrigatorio not in campos:
            erros.append(f"campo obrigatorio ausente: {obrigatorio}")

    return ResultadoParse(ok=not erros, campos=campos, erros=erros)
