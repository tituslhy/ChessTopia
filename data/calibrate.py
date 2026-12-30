"""Fit Maia sampling to Chess.com Live Chess moves, without storing games or names.

Download https://data.mendeley.com/public-api/zip/m2wxzmhv6s/download/1
uv run --python 3.12 --with openpyxl --with chess --with onnxruntime python data/calibrate.py archive.zip
Source: Durge, Pawar, Harshad & Jagjit (2025), doi:10.17632/m2wxzmhv6s.1
For 2000+ use "-" instead of archive.zip and pipe in zstd -dc of the first
32 MiB of https://database.lichess.org/standard/lichess_db_standard_rated_2025-11.pgn.zst
"""
import random
import json
import re
import sys
from collections import defaultdict
from io import BytesIO
from zipfile import ZipFile

import chess
import numpy as np
import onnxruntime as ort
from openpyxl import load_workbook

rng = random.Random(3421)
centers = list(range(400, 2401, 200))


def move_id(move, flip):
    if move.promotion:
        return 4096 + (move.from_square % 8 * 8 + move.to_square % 8) * 4 + 5 - move.promotion
    return (move.from_square ^ flip) * 64 + (move.to_square ^ flip)


def high_rated_games():
    headers = {}
    for line in sys.stdin:
        if line.startswith('[Event '):
            headers = {}
        if line.startswith('['):
            name, _, value = line[1:].partition(' "')
            headers[name] = value.split('"')[0]
        if not line.startswith('1. ') or 'BOT' in headers.values():
            continue
        if not headers.get('Event', '').startswith(('Rated Rapid', 'Rated Blitz', 'Rated Bullet')):
            continue
        moves = re.sub(r'\{[^}]*\}|\d+\.+|[?!]', '', line).split()[:-1]
        yield (headers['WhiteElo'], headers['BlackElo'], headers['TimeControl'], ' '.join(moves))


def online_games(path):
    with ZipFile(path) as z:
        wb = load_workbook(BytesIO(z.read(z.namelist()[0])), read_only=True)
    rows = list(wb['GamesByYear'].values)[1:]
    rng.shuffle(rows)
    for row in rows:
        if row[0] == 'Live Chess':
            yield row[6], row[7], row[8], row[14]


def sample(path):
    high = path == '-'
    seen = set()
    groups = defaultdict(list)
    for w, b, clock, sequence in (high_rated_games() if high else online_games(path)):
        if not sequence or sequence in seen:
            continue
        seen.add(sequence)
        try:
            white, black = int(w), int(b)
            times = [int(x) for x in str(clock).split('+')]
        except (ValueError, TypeError):
            continue
        if not times[0] or abs(white-black) > 250:
            continue
        duration = times[0] + (times[1] * 40 if len(times) == 2 else 0)
        speed = 'bullet' if duration < 180 else 'blitz' if duration < 600 else 'rapid'
        moves = sequence.split()
        if len(moves) < 12:
            continue
        # Sample up to two positions per game, including both colors.
        for side, rating in enumerate((white, black)):
            band = 200 * ((rating + 100) // 200)
            group = groups[band, speed]
            if band not in centers or len(group) >= 700 or (high and band < 2000):
                continue
            ply = rng.randrange(2+side, len(moves), 2)
            board = chess.Board()
            try:
                for move in moves[:ply]:
                    board.push_san(move) if high else board.push_uci(move)
                actual = board.parse_san(moves[ply]) if high else board.parse_uci(moves[ply])
            except ValueError:
                continue
            legal = list(board.legal_moves)
            if len(legal) < 2 or actual not in legal:
                continue
            flip = 0 if board.turn else 56
            features = np.zeros((64, 12), np.float32)
            for sq, p in board.piece_map().items():
                features[sq ^ flip, p.piece_type-1 + 6*(p.color != board.turn)] = 1
            # Force actual move into column zero.
            ids = [move_id(actual, flip)] + [move_id(m, flip) for m in legal if m != actual]
            group.append((features, ids, rating, board.fen()))
    return groups


def predict(session, group, shift):
    result = np.full((len(group), max(len(item[1]) for item in group)), -np.inf)
    for i in range(0, len(group), 32):
        batch = group[i:i+32]
        elos = np.clip(np.array([x[2] for x in batch], np.float32) + shift, 400, 2800)
        inputs = {'tokens': np.stack([x[0] for x in batch]), 'elo_self': elos, 'elo_oppo': elos}
        logits = session.run(['logits_move'], inputs)[0]
        for j, (_, ids, _, _) in enumerate(batch):
            result[i+j, :len(ids)] = logits[j, ids]
    return result - result.max(axis=1, keepdims=True)


def fit(logits):
    # Minimize mean negative log probability of the actual moves.
    def nll(temp):
        return (np.log(np.exp(logits/temp).sum(axis=1)) - logits[:, 0]/temp).mean()
    temperatures = np.arange(.5, 1.61, .005)
    best = min(temperatures, key=nll)
    return round(float(best), 3), round(float(nll(best)), 5)


if __name__ == '__main__':
    groups = sample(sys.argv[1])
    if '--hybrid' in sys.argv:
        rows = []
        for band in centers:
            if (band >= 2000) != (sys.argv[1] == '-'):
                continue
            for speed in ['rapid', 'blitz', 'bullet']:
                for _, ids, rating, fen in groups[band, speed][:60]:
                    board = chess.Board(fen)
                    flip = 0 if board.turn else 56
                    played = next(m.uci() for m in board.legal_moves if move_id(m, flip) == ids[0])
                    rows.append([rating, speed.title(), fen, played])
        print(json.dumps(rows))
        sys.exit()
    if '--styles' in sys.argv:
        print(json.dumps([[band, row[3]] for band in (800,1200,1800)
                          for row in groups[band, 'rapid'][:100]]))
        sys.exit()
    settings = ort.SessionOptions()
    settings.intra_op_num_threads = 4
    settings.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_BASIC
    model = ort.InferenceSession('public/maia3-5m.fp16.onnx', settings, providers=['CPUExecutionProvider'])
    for band in centers:
        for speed in ['rapid','blitz','bullet']:
            group = groups[band, speed]
            if group:
                print(band, speed, len(group), fit(predict(model, group, 0)), flush=True)

