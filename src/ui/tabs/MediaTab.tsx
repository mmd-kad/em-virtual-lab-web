/**
 * Media tab — the electromagnetic constants of both half-spaces, the quick
 * materials, the swap button and the derived quantities (n, η, λ, α, tan δ, δs).
 * Counterpart of the MATLAB "Media" tab.
 */
import type { JSX } from 'preact';
import { MATERIALS } from '../../core/materials';
import { cxTxt, eng, fixed, g6 } from '../../lib/format';
import { S } from '../../i18n/en';
import { applyMaterial, params, setMedia, single, swapMedia } from '../../state/store';
import { Button, Card, Field, NumField, Select, Stat } from '../widgets';
import { Rich } from '../Rich';

export function MediaTab(): JSX.Element {
  const P = params.value;
  const S0 = single.value;
  const pec = P.mode === 'pec';

  return (
    <div class="tab-body media-tab">
      <div class="media-pair">
        <Card title={S.media.title1}>
          <Field label={<Rich text={S.media.eps} />}>
            <NumField value={P.eps1} onCommit={(v) => setMedia(1, { eps: v })} min={1e-6} max={1e4} />
          </Field>
          <Field label={<Rich text={S.media.mu} />}>
            <NumField value={P.mu1} onCommit={(v) => setMedia(1, { mu: v })} min={1e-6} max={1e4} />
          </Field>
          <Field label={S.media.sigma}>
            <NumField value={P.sigma1} onCommit={(v) => setMedia(1, { sigma: v })} min={0} max={1e9} />
          </Field>
        </Card>

        <div class="media-swap">
          <Button label="⇄" kind="ghost" onClick={swapMedia} title={S.common.swap} />
        </div>

        <Card title={S.media.title2}>
          <Field label={<Rich text={S.media.eps} />}>
            <NumField value={P.eps2} disabled={pec} onCommit={(v) => setMedia(2, { eps: v })} min={1e-6} max={1e4} />
          </Field>
          <Field label={<Rich text={S.media.mu} />}>
            <NumField value={P.mu2} disabled={pec} onCommit={(v) => setMedia(2, { mu: v })} min={1e-6} max={1e4} />
          </Field>
          <Field label={S.media.sigma}>
            <NumField value={P.sigma2} disabled={pec} onCommit={(v) => setMedia(2, { sigma: v })} min={0} max={1e9} />
          </Field>
        </Card>
      </div>

      {pec ? <p class="note">
        <Rich text={S.media.pecNote} />
      </p> : null}

      <div class="row gap">
        <Field label={S.controls.materials}>
          <Select
            value=""
            options={[{ value: '', label: '—' }, ...MATERIALS.map((m) => ({ value: m.id, label: S.materials[m.id] ?? m.id }))]}
            onChange={(v) => {
              if (v) applyMaterial(v);
            }}
          />
        </Field>
      </div>

      <p class="hint">
        <Rich text={S.media.hint} />
      </p>

      {S0 ? (
        <div class="grid-2">
          <Card title={S.media.derived1}>
            <div class="stat-grid">
              <Stat label="n₁" value={cxTxt(S0.n1.re, S0.n1.im, 5)} />
              <Stat label="η₁ [Ω]" value={cxTxt(S0.eta1.re, S0.eta1.im, 5)} />
              <Stat label="λ₁" value={eng(S0.lambda1, 'm')} />
              <Stat label="α₁ [Np/m]" value={g6(S0.att1)} />
              <Stat label="tan δ₁" value={g6(S0.tan_delta1)} />
              <Stat label="δs₁" value={Number.isFinite(S0.skin1) ? eng(S0.skin1, 'm') : '∞'} />
            </div>
          </Card>
          <Card title={S.media.derived2}>
            {pec ? (
              <p class="note">{S.controls.modePec}</p>
            ) : (
              <div class="stat-grid">
                <Stat label="n₂" value={cxTxt(S0.n2.re, S0.n2.im, 5)} />
                <Stat label="η₂ [Ω]" value={cxTxt(S0.eta2.re, S0.eta2.im, 5)} />
                <Stat label="λ₂" value={eng(S0.lambda2, 'm')} />
                <Stat label="α₂ [Np/m]" value={g6(S0.att2)} />
                <Stat label="tan δ₂" value={g6(S0.tan_delta2)} />
                <Stat label="δs₂" value={Number.isFinite(S0.skin2) ? eng(S0.skin2, 'm') : '∞'} />
              </div>
            )}
          </Card>
        </div>
      ) : null}

      <Card title="Propagation constants">
        {S0 ? (
          <div class="stat-grid four">
            <Stat label="k₀ [rad/m]" value={g6(S0.k0)} />
            <Stat label="k₁ [rad/m]" value={cxTxt(S0.k1.re, S0.k1.im, 5)} />
            <Stat label="k₂ [rad/m]" value={pec ? 'PEC' : cxTxt(S0.k2.re, S0.k2.im, 5)} />
            <Stat label="ω [rad/s]" value={g6(S0.omega)} />
            <Stat label="λ₀" value={eng(S0.lambda0, 'm')} />
            <Stat label="θc" value={Number.isNaN(S0.theta_c_deg) ? '—' : `${fixed(S0.theta_c_deg, 3)}°`} />
            <Stat
              label="θB"
              value={Number.isNaN(S0.theta_B_deg) ? '—' : `${fixed(S0.theta_B_deg, 3)}°`}
              hint={Number.isNaN(S0.theta_B_deg) ? undefined : S0.theta_B_src}
            />
            <Stat label="regime" value={S.regimes[S0.regime]} />
          </div>
        ) : (
          <p class="note">{S.status.invalid}</p>
        )}
      </Card>
    </div>
  );
}