/**
 * The formula panel of the "Results and Theory" tab: the same equations as
 * updateTheory() in the MATLAB app (Section 3 of the specification), written for
 * KaTeX instead of MATLAB's restricted LaTeX interpreter.
 */
export interface Eq {
  tex: string;
  note?: string;
}

export const THEORY: Eq[] = [
  {
    tex: String.raw`n_1\sin\theta_i = n_2\sin\theta_t,\qquad k_x = k_1\sin\theta_i = k_2\sin\theta_t`,
    note: 'Snell',
  },
  {
    tex: String.raw`\Gamma_{TE}=\frac{\eta_2\cos\theta_i-\eta_1\cos\theta_t}{\eta_2\cos\theta_i+\eta_1\cos\theta_t},\qquad \tau_{TE}=1+\Gamma_{TE}`,
    note: 'TE',
  },
  {
    tex: String.raw`\Gamma_{TM}=\frac{\eta_2\cos\theta_t-\eta_1\cos\theta_i}{\eta_2\cos\theta_t+\eta_1\cos\theta_i},\qquad 1+\Gamma_{TM}=\tau_{TM}\frac{\cos\theta_t}{\cos\theta_i}`,
    note: 'TM',
  },
  {
    tex: String.raw`R=|\Gamma|^2,\qquad T=|\tau|^2\frac{\eta_1}{\eta_2}\frac{\operatorname{Re}(\cos\theta_t)}{\cos\theta_i}\;\text{(lossless)},\qquad R+T=1`,
    note: 'Power',
  },
  {
    tex: String.raw`\theta_B=\arctan\frac{n_2}{n_1}\;\;(\text{TM only}),\qquad \Gamma_{TM}(\theta_B)=0`,
    note: 'Brewster',
  },
  {
    tex: String.raw`\theta_c=\arcsin\frac{n_2}{n_1}\;\;(n_1>n_2),\qquad |\Gamma|=1,\; T=0\;\;\text{for}\;\;\theta_i\ge\theta_c`,
    note: 'Critical angle',
  },
  {
    tex: String.raw`\cos\theta_t=-j\sqrt{\left(\frac{n_1}{n_2}\sin\theta_i\right)^2-1},\quad \alpha=k_0\sqrt{n_1^2\sin^2\theta_i-n_2^2},\quad \delta=\frac{1}{\alpha}`,
    note: 'Total internal reflection',
  },
  {
    tex: String.raw`\mathrm{TE}\ (z<0):\ |E_y|=\left|1+\Gamma e^{+2jk_{z1}z}\right|,\quad \eta_1|H_x|=\cos\theta_i\left|1-\Gamma e^{+2jk_{z1}z}\right|\\ \mathrm{TM}\ (z<0):\ \eta_1|H_y|=\left|1-\Gamma e^{+2jk_{z1}z}\right|,\quad |E_x|=\cos\theta_i\left|1+\Gamma e^{+2jk_{z1}z}\right|`,
    note: 'Standing wave',
  },
  {
    tex: String.raw`\mathrm{SWR}=\frac{1+|\Gamma|}{1-|\Gamma|},\qquad \angle\Gamma+2k_{z1}z=\begin{cases}2\pi m & \text{max}\\ (2m+1)\pi & \text{min}\end{cases}`,
    note: 'SWR and extrema',
  },
  {
    tex: String.raw`\Gamma=-1,\quad \tau=0,\quad |J_s|=2|H_i|\cos\theta_i\;\text{(TE)},\quad |J_s|=2|H_i|\;\text{(TM)}`,
    note: 'Perfect conductor',
  },
  {
    tex: String.raw`\epsilon_c=\epsilon_r-j\frac{\sigma}{\omega\epsilon_0},\quad n=\sqrt{\epsilon_c\mu_r},\quad \eta=\eta_0\sqrt{\frac{\mu_r}{\epsilon_c}}`,
    note: 'Lossy medium',
  },
  {
    tex: String.raw`\alpha=-\operatorname{Im}(k_z),\qquad \delta_s=\frac{1}{\alpha},\qquad |E(z)|\propto e^{-\alpha z}\;\;(\text{power}: e^{-2\alpha z})`,
    note: 'Attenuation',
  },
];