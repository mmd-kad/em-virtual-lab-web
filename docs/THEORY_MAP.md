# Theory map — where each formula lives

The Results tab's theory panel (`src/lib/theory.ts`, KaTeX-rendered) groups
the Fresnel-theory formulas. This map ties each group to the live numbers
and visuals that substitute into it elsewhere in the app.

| Formula group | Live values / visuals |
|---|---|
| Snell | θt in the result strip, Live values and Results → Geometry; the transmitted-ray arrow and θt arc on the maps (geometry overlay). |
| TE | Γ, τ for TE in Coefficients; TE curve on every sweep chart; ⊙ glyph on the maps in TE mode. |
| TM | Γ, τ for TM in Coefficients; TM curve on sweep charts; in-plane arrow glyph on the maps in TM mode. |
| Power | R, T, R+T in Results → Power; R and T charts in sweep power mode. |
| Brewster | θB (with source) in Results → Special angles; labelled markers with values on sweep charts for **both** polarizations; "Go to Brewster" jumps θi there. |
| Critical angle | θc in Results → Special angles; labelled marker on sweep charts; "Go to critical angle". |
| Total internal reflection | Regime label "TIR"; evanescent band with 1/e depth δ drawn on the maps; δ in Standing notes. |
| Standing wave | Standing tab envelopes + instantaneous curve; node/antinode markers. |
| SWR and extrema | SWR in the strip and Results → Power; extrema table (min/max positions) in the Standing tab. |
| Perfect conductor | Γ = −1, τ = 0 in Coefficients; PEC surface group (Js, ρs) in Results; no transmitted ray on the maps. |
| Lossy medium | α, tan δ and skin depth in Media derived values; damped stripes on the maps. |
| Attenuation | α₁/α₂ in Results → Media and Live values; eng() SI formatting throughout. |
