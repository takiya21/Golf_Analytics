import React from 'react';
import { OUTCOMES, PENALTIES, SHOT_RESULTS, shotTypeOf } from '../constants/shot';
import { toggleOutcome } from '../utils/shotTags';

// カップインは「ホールアウト」のボタンで記録する
const CONTACTS = Object.entries(SHOT_RESULTS).filter(([value]) => value !== 'cup_in');

const Choices = ({ title, options, isChosen, onChoose }) => (
  <fieldset className="memo-result-group">
    <legend>{title}</legend>
    <div>
      {options.map(([value, label]) => (
        <button key={value} type="button" aria-pressed={isChosen(value)} onClick={() => onChoose(value)}>{label}</button>
      ))}
    </div>
  </fieldset>
);

/** 打った後に、結果と罰打を押して入れる欄。押すたびに保存し、もう一度押すと取り消す */
const ShotResultInput = ({ shot, onChange, onClose }) => {
  const chosen = shot.outcomes || [];
  return (
    <div className="memo-result" role="group" aria-label={`${shot.number}打目の結果`}>
      <p className="memo-result-title">{shot.number}打目の結果{shot.club && `（${shot.club}）`}</p>
      <Choices
        title="当たり"
        options={CONTACTS.map(([value, r]) => [value, r.short])}
        isChosen={(value) => shot.shotResult === value}
        onChoose={(value) => onChange((s) => ({ shotResult: s.shotResult === value ? '' : value }))}
      />
      <Choices
        title="行き先（複数可）"
        options={Object.entries(OUTCOMES).map(([value, o]) => [value, o.label])}
        isChosen={(value) => chosen.includes(value)}
        onChoose={(value) => onChange((s) => ({ outcomes: toggleOutcome(s.outcomes, value) }))}
      />
      <Choices
        title="OB・罰打"
        options={Object.entries(PENALTIES).map(([value, p]) => [value, `${p.label} +${p.strokes}`])}
        isChosen={(value) => shot.penalty === value}
        onChoose={(value) => onChange((s) => {
          const penalty = s.penalty === value ? '' : value;
          return { penalty, shotType: shotTypeOf({ ...s, penalty }) };
        })}
      />
      <button type="button" className="memo-record-btn is-next" onClick={onClose}>閉じる</button>
    </div>
  );
};

export default ShotResultInput;
