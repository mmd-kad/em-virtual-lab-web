/**
 * The control surface (B1a): ONE component in ONE place in the DOM. CSS decides
 * whether it appears as the bottom sheet (compact), the inline-end drawer (medium)
 * or the static column (expanded/large); the duplicates that the sheet's peek row
 * provides (incidence slider, TE/TM switch) are hidden by CSS below 600px rather
 * than by a JS branch, so the first paint is already correct.
 */
import { useState } from 'preact/hooks';
import type { JSX } from 'preact';
import { S } from '../i18n/en';
import {
  gotoBrewster,
  gotoCritical,
  gotoNormal,
  params,
  resetAll,
  setFrequency,
  setMode,
  setPol,
  setTheta,
  solution,
  tab,
  theta,
} from '../state/store';
import { Button, Field, NumField, Select, Slider } from './widgets';
import { Group } from './Group';
import { PresetChips } from './PresetChips';
import { Rich } from './Rich';

const FREQ_UNITS = [
  { value: 'Hz', scale: 1 },
  { value: 'kHz', scale: 1e3 },
  { value: 'MHz', scale: 1e6 },
  { value: 'GHz', scale: 1e9 },
  { value: 'THz', scale: 1e12 },
] as const;

export function Controls(): JSX.Element {
  const P = params.value;
  const S0 = solution.value.S;
  const [unit, setUnit] = useState<(typeof FREQ_UNITS)[number]['value']>('GHz');
  const scale = FREQ_UNITS.find((u) => u.value === unit)?.scale ?? 1e9;
  const [explainSpecial, setExplainSpecial] = useState(false);

  const brewsterOk = !!S0 && Number.isFinite(S0.theta_B_deg);
  const criticalOk = !!S0 && Number.isFinite(S0.theta_c_deg) && S0.mode !== 'pec';

  return (
    <div class="controls-inner">
      <Group title={S.groups.source} collapsible={false}>
        <Field label={S.controls.mode}>
          <div class="segmented" role="group" aria-label={S.controls.mode}>
            <button type="button" class={P.mode === 'dielectric' ? 'is-active' : ''} aria-pressed={P.mode === 'dielectric'} onClick={() => setMode('dielectric')}>
              {S.controls.modeDielectric}
            </button>
            <button type="button" class={P.mode === 'pec' ? 'is-active' : ''} aria-pressed={P.mode === 'pec'} onClick={() => setMode('pec')}>
              {S.controls.modePec}
            </button>
          </div>
        </Field>

        <Field label={S.controls.pol} class="field-pol">
          <div class="segmented" role="group" aria-label={S.controls.pol}>
            <button type="button" class={P.pol === 'TE' ? 'is-active' : ''} aria-pressed={P.pol === 'TE'} onClick={() => setPol('TE')}>
              {S.controls.polTeShort}
            </button>
            <button type="button" class={P.pol === 'TM' ? 'is-active' : ''} aria-pressed={P.pol === 'TM'} onClick={() => setPol('TM')}>
              {S.controls.polTmShort}
            </button>
          </div>
        </Field>

        <Field label={<Rich text={S.controls.freq} />}>
          <div class="row">
            <NumField value={P.f_Hz / scale} onCommit={(v) => setFrequency(v * scale)} width="100%" min={1e6 / scale} max={1e11 / scale} stepMode="log" />
            <Select
              value={unit}
              ariaLabel={S.controls.freqUnit}
              options={FREQ_UNITS.map((u) => ({ value: u.value, label: u.value }))}
              onChange={(v) => setUnit(v)}
            />
          </div>
        </Field>

        <Button
          label={<Rich text={S.groups.openMedia} />}
          kind="ghost"
          onClick={() => {
            tab.value = 'media';
          }}
          title="Permittivity, permeability and conductivity of both half-spaces"
        />
      </Group>

      <Group title={S.groups.incidence} collapsible={false}>
        <Field label={<Rich text={S.controls.theta} />}>
          <NumField
            value={theta.value}
            min={0}
            max={89.9}
            onCommit={(v) => setTheta(Math.min(89.9, Math.max(0, v)))}
            step={1}
            suffix="°"
          />
        </Field>
        <div class="field-theta-slider">
          <Slider
            label={<Rich text={S.controls.thetaShort} />}
            ariaLabel={S.a11y.incidenceDegrees}
            min={0}
            max={89.9}
            step={0.1}
            value={theta.value}
            onInput={(v) => setTheta(v)}
            format={(v) => `${v.toFixed(1)}°`}
          />
        </div>
        <div class="btn-row">
          <Button label={S.common.normalIncidence} onClick={gotoNormal} kind="ghost" />
          <Button
            label={S.common.goBrewster}
            onClick={() => {
              if (brewsterOk) gotoBrewster();
              else setExplainSpecial(true);
            }}
            kind="ghost"
            ariaDescribedBy={!brewsterOk ? 'special-angle-reason' : undefined}
            title={brewsterOk && S0 ? `theta_B = ${S0.theta_B_deg.toFixed(3)}° [${S0.theta_B_src}]` : S.common.noBrewster}
          />
          <Button
            label={S.common.goCritical}
            onClick={() => {
              if (criticalOk) gotoCritical();
              else setExplainSpecial(true);
            }}
            kind="ghost"
            ariaDescribedBy={!criticalOk ? 'special-angle-reason' : undefined}
            title={criticalOk && S0 ? `theta_c = ${S0.theta_c_deg.toFixed(3)}°` : S.common.noCritical}
          />
        </div>
        {!brewsterOk || !criticalOk ? (
          <p class="btn-reason" id="special-angle-reason" data-testid="special-angle-reason" data-explained={explainSpecial ? 'true' : undefined}>
            {P.mode === 'pec'
              ? S.common.pecNotApplicable
              : `${!brewsterOk ? S.common.noBrewster : ''}${!brewsterOk && !criticalOk ? ' ' : ''}${!criticalOk ? S.common.noCritical : ''}`}
          </p>
        ) : null}
      </Group>

      <Group title={S.groups.presets} collapsible={false}>
        <PresetChips />
        <div class="btn-row">
          <Button label={S.common.reset} onClick={resetAll} kind="ghost" />
        </div>
      </Group>
    </div>
  );
}
