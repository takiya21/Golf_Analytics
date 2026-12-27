import React from 'react';
import { COURSE } from '../data/course';
import { toCardRows } from '../utils/scoreCard';
import '../styles/scoreCard.css';

const MARKS = {
  eagle: { label: 'イーグル以上', shape: <><circle cx="16" cy="16" r="13" /><circle cx="16" cy="16" r="10" /></> },
  birdie: { label: 'バーディ', shape: <circle cx="16" cy="16" r="12" /> },
  bogey: { label: 'ボギー', shape: <path d="M16 2.5 L30 28 L2.5 27.4 Z" /> },
  double: { label: 'ダブルボギー', shape: <path d="M4 4.6 L28 4 L28.4 28 L4.4 28.4 Z" /> },
};

/** 1ラウンド分の紙のスコアカード。○△□ は Par との差を表す */
const ScoreCard = ({ holes }) => (
  <div className="score-card">
    {toCardRows(COURSE.holes, holes).map(({ label, cells, par, score }) => (
      <table key={label}>
        <thead>
          <tr>{cells.map((c) => <th key={c.number} scope="col">{c.number}</th>)}<th scope="col">{label}</th></tr>
        </thead>
        <tbody>
          <tr className="score-card-par">{cells.map((c) => <td key={c.number}>{c.par}</td>)}<td>{par}</td></tr>
          <tr className="score-card-score">
            {cells.map((c) => (
              <td key={c.number}>
                {MARKS[c.mark] && (
                  <svg viewBox="0 0 32 32" role="img" aria-label={MARKS[c.mark].label}>{MARKS[c.mark].shape}</svg>
                )}
                <span>{c.score ?? ''}</span>
              </td>
            ))}
            <td><span>{score ?? ''}</span></td>
          </tr>
        </tbody>
      </table>
    ))}
  </div>
);

export default ScoreCard;
