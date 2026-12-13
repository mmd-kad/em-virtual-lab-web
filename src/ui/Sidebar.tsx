/**
 * The always-visible control panel — the web counterpart of the "Controls" panel
 * in gui/EM_VirtualLab.m: medium model, polarization, frequency, incidence angle,
 * the three angle shortcuts, the preset list, reset, and the animation transport.
 */
import { useState } from 'preact/hooks';
import type { JSX } from 'preact';
import { PRESETS } from '../core/presets';
import { S } from '../i18n/en';
import {
  anim,
  theta,
  applyPreset,
  gotoBrewster,
  gotoCritical,
  gotoNormal,
  params,
  playing,
  resetAll,
  setFrequency,
  setMode,
  setPol,
  setTheta,
  solution,
  speed,
} from '../state/store';
import { Button, Field, NumField, Select, Slider } from './widgets';

export function Sidebar(props: { onPhase: (deg: number) => void }): JSX.Element {
  const P = params.value;
  const S0 = solution.value.S;
  const [unit, setUnit] = useState<'GHz' | 'MHz'>('GHz');
  const scale = unit === 'GHz' ? 1e9 : 1e6;
  const [phaseDeg, setPhaseDeg] = useState(0);

  const brewsterOk = !!S0 && Number.isFinite(S0.theta_B_deg);
  const criticalOk = !!S0 && Number.isFinite(S0.theta_c_deg) && S0.mode !== 'pec';

  return (
    <aside class="sidebar">
      <div class="brand">
        <span class="brand-mark">EM</span>
        <div>
          <div class="brand-title">{S.appTitle}</div>
          <div class="brand-sub">{S.appSubtitle}</div>
        </div>
      </div>

      <Field label={S.controls.mode}>
        <Select
          value={P.mode}
          options={[
            { value: 'dielectric', label: S.controls.modeDielectric },
            { value: 'pec', label: S.controls.modePec },
          ]}
          onChange={(v) => setMode(v)}
        />
      </Field>

      <Field label={S.controls.pol}>
        <Select
          value={P.pol}
          options={[
            { value: 'TE', label: S.controls.polTE },
            { value: 'TM', label: S.controls.polTM },
          ]}
          onChange={(v) => setPol(v)}
        />
      </Field>

      <Field label={S.controls.freq}>
        <div class="row">
          <NumField value={P.f_Hz / scale} onCommit={(v) => setFrequency(v * scale)} width="100%" />
          <Select
            value={unit}
            options={[
              { value: 'GHz', label: 'GHz' },
              { value: 'MHz', label: 'MHz' },
            ]}
            onChange={(v) => setUnit(v)}
          />
        </div>
      </Field>

      <Field label={`${S.controls.theta}  ·  ${theta.value.toFixed(2)}°`}>
        <NumField
          value={theta.value}
          min={0}
          max={89.9}
          onCommit={(v) => setTheta(Math.min(89.9, Math.max(0, v)))}
          suffix="°"
        />
      </Field>
      <Slider
        min={0}
        max={89.9}
        step={0.1}
        value={theta.value}
        onInput={(v) => setTheta(v)}
        format={(v) => `${v.toFixed(1)}°`}
      />

      <div class="btn-row">
        <Button label={S.common.normalIncidence} onClick={gotoNormal} kind="ghost" />
        <Button
          label={S.common.goBrewster}
          onClick={gotoBrewster}
          kind="ghost"
          disabled={!brewsterOk}
          title={brewsterOk && S0 ? `θB = ${S0.theta_B_deg.toFixed(3)}°  [${S0.theta_B_src}]` : 'no Brewster angle here'}
        />
        <Button
          label={S.common.goCritical}
          onClick={gotoCritical}
          kind="ghost"
          disabled={!criticalOk}
          title={criticalOk && S0 ? `θc = ${S0.theta_c_deg.toFixed(3)}°` : 'no critical angle here'}
        />
      </div>

      <Field label={S.controls.presets}>
        <Select
          value=""
          options={[{ value: '', label: S.common.preset }, ...PRESETS.map((p) => ({ value: p.id, label: S.presets[p.id] ?? p.id }))]}
          onChange={(v) => {
            if (v) applyPreset(v);
          }}
        />
      </Field>

      <div class="btn-row">
        <Button label={S.common.reset} onClick={resetAll} kind="ghost" />
      </div>

      <div class="divider" />

      <div class="btn-row">
        <Button
          label={playing.value ? S.common.pause : S.common.play}
          kind="primary"
          active={playing.value}
          onClick={() => {
            playing.value = !playing.value;
            anim.playing = playing.value;
          }}
        />
      </div>
      <Slider
        label={S.common.speed}
        min={0.1}
        max={5}
        step={0.1}
        value={speed.value}
        onInput={(v) => {
          speed.value = v;
        }}
        format={(v) => `${v.toFixed(1)}×`}
      />
      <Slider
        label={S.common.phase}
        min={0}
        max={360}
        step={1}
        value={phaseDeg}
        onInput={(v) => {
          setPhaseDeg(v);
          props.onPhase(v);
        }}
        format={(v) => `${v.toFixed(0)}°`}
      />
    </aside>
  );
}