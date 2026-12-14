/**
 * The control column. Desktop: three titled cards — Source, Incidence, Presets
 * (Phase 1 §4.1). Phone: the same groups as accordions with only "Incidence"
 * open, so the canvases and the transport bar stay above the fold.
 *
 * The playback controls moved to the transport bar attached to the canvases
 * (§4.2); the preset <select> became chips (§4.4).
 */
import { useState } from 'preact/hooks';
import type { JSX } from 'preact';
import { S } from '../i18n/en';
import { useMedia } from '../lib/useMedia';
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

export function Sidebar(): JSX.Element {
  const P = params.value;
  const S0 = solution.value.S;
  const [unit, setUnit] = useState<'GHz' | 'MHz'>('GHz');
  const scale = unit === 'GHz' ? 1e9 : 1e6;
  const narrow = useMedia('(max-width: 719px)');

  const brewsterOk = !!S0 && Number.isFinite(S0.theta_B_deg);
  const criticalOk = !!S0 && Number.isFinite(S0.theta_c_deg) && S0.mode !== 'pec';

  return (
    <aside class="sidebar" data-testid="controls">
      <div class="brand">
        <span class="brand-mark">EM</span>
        <div>
          <div class="brand-title">{S.appTitle}</div>
          <div class="brand-sub">{S.appSubtitle}</div>
        </div>
      </div>

      <Group title={S.groups.source} collapsible={narrow} defaultOpen>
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
              ariaLabel={S.controls.freqUnit}
              options={[
                { value: 'GHz', label: 'GHz' },
                { value: 'MHz', label: 'MHz' },
              ]}
              onChange={(v) => setUnit(v)}
            />
          </div>
        </Field>

        <Button
          label={S.groups.openMedia}
          kind="ghost"
          onClick={() => {
            tab.value = 'media';
          }}
          title="Permittivity, permeability and conductivity of both half-spaces"
        />
      </Group>

      <Group title={S.groups.incidence} collapsible={narrow} defaultOpen>
        <Field label={<Rich text={S.controls.theta} />}>
          <NumField
            value={theta.value}
            min={0}
            max={89.9}
            onCommit={(v) => setTheta(Math.min(89.9, Math.max(0, v)))}
            suffix="°"
          />
        </Field>
        <Slider
          label={<Rich text={S.controls.thetaShort} />}
          ariaLabel="Incidence angle in degrees"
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
            title={brewsterOk && S0 ? `theta_B = ${S0.theta_B_deg.toFixed(3)}° [${S0.theta_B_src}]` : S.common.noBrewster}
          />
          <Button
            label={S.common.goCritical}
            onClick={gotoCritical}
            kind="ghost"
            disabled={!criticalOk}
            title={criticalOk && S0 ? `theta_c = ${S0.theta_c_deg.toFixed(3)}°` : S.common.noCritical}
          />
        </div>
        {!brewsterOk || !criticalOk ? (
          <p class="btn-reason">
            {P.mode === 'pec'
              ? S.common.pecNotApplicable
              : `${!brewsterOk ? S.common.noBrewster : ''}${!brewsterOk && !criticalOk ? ' ' : ''}${!criticalOk ? S.common.noCritical : ''}`}
          </p>
        ) : null}
      </Group>

      <Group title={S.groups.presets} collapsible={narrow} defaultOpen={false}>
        <PresetChips />
        <div class="btn-row">
          <Button label={S.common.reset} onClick={resetAll} kind="ghost" />
        </div>
      </Group>
    </aside>
  );
}
