function export_golden()
%EXPORT_GOLDEN Cross-language golden fixtures for the TypeScript port.
%   Writes tests/fixtures/matlab_golden.json with 500+ cases covering every
%   regime (lossless, TIR, lossy, magnetic, PEC, grazing, matched media).
%   Complex numbers are split into {re, im}; non-finite values become the
%   strings "Inf", "-Inf", "NaN" (JSON has no Infinity/NaN literals).
%
%   Run once from MATLAB (the repo is the ground truth):
%       matlab -batch "cd('<webrepo>/tools'); export_golden"
%
%   The TypeScript golden test compares against these values at 1e-10
%   relative (numeric Brewster angles at 2e-6 absolute).

here = fileparts(mfilename('fullpath'));
webroot = fileparts(here);
addpath(fullfile(webroot, '..', 'em-virtual-lab-matlab', 'core'));

cases = buildCases();
n = numel(cases);
records = cell(1, n);
for k = 1:n
    ov = cases{k};
    P = em_defaults(ov);
    S = em_solve(P);
    r = struct();
    r.input = struct('mode', P.mode, 'pol', P.pol, 'f_Hz', P.f_Hz, ...
        'theta_i_deg', P.theta_i_deg, 'eps1', P.eps1, 'mu1', P.mu1, ...
        'sigma1', P.sigma1, 'eps2', P.eps2, 'mu2', P.mu2, 'sigma2', P.sigma2);
    r.n1 = jcx(S.n1); r.n2 = jcx(S.n2);
    r.eta1 = jcx(S.eta1); r.eta2 = jcx(S.eta2);
    r.k0 = jnum(S.k0); r.k1 = jcx(S.k1); r.k2 = jcx(S.k2);
    r.lambda0 = jnum(S.lambda0); r.lambda1 = jnum(S.lambda1); r.lambda2 = jnum(S.lambda2);
    r.eps1c = jcx(S.eps1c); r.eps2c = jcx(S.eps2c);
    r.att1 = jnum(S.att1); r.att2 = jnum(S.att2);
    r.skin1 = jnum(S.skin1); r.skin2 = jnum(S.skin2);
    r.tan_delta1 = jnum(S.tan_delta1); r.tan_delta2 = jnum(S.tan_delta2);
    r.sin_i = jnum(S.sin_i); r.cos_i = jnum(S.cos_i);
    r.sin_t = jcx(S.sin_t); r.cos_t = jcx(S.cos_t);
    r.kx = jcx(S.kx); r.kz1 = jcx(S.kz1); r.kz2 = jcx(S.kz2);
    r.theta_t_deg = jnum(S.theta_t_deg);
    r.Gamma = jcx(S.Gamma); r.tau = jcx(S.tau);
    r.absGamma = jnum(S.absGamma); r.phaseGamma_deg = jnum(S.phaseGamma_deg);
    r.abstau = jnum(S.abstau); r.phasetau_deg = jnum(S.phasetau_deg);
    r.R = jnum(S.R); r.T = jnum(S.T); r.Aabs = jnum(S.Aabs);
    r.theta_B_deg = jnum(S.theta_B_deg); r.theta_B_src = S.theta_B_src;
    r.theta_c_deg = jnum(S.theta_c_deg);
    r.is_TIR = logical(S.is_TIR);
    r.alpha = jnum(S.alpha); r.delta = jnum(S.delta); r.vx = jnum(S.vx);
    r.regime = S.regime{1};
    % field samples at three points (total E and H, plus both sides at z=0)
    pts = [0, 0; 0.3*S.lambda0, -0.5*S.lambda0; -0.7*S.lambda0, 0.25*S.lambda0];
    fs = cell(1, size(pts, 1));
    for q = 1:size(pts, 1)
        F = em_fields(S, pts(q, 1), pts(q, 2));
        fq = struct();
        fq.x = jnum(pts(q, 1)); fq.z = jnum(pts(q, 2));
        fq.E = jvec(F.E); fq.H = jvec(F.H);
        fq.E1 = jvec(F.E1); fq.E2 = jvec(F.E2);
        fq.H1 = jvec(F.H1); fq.H2 = jvec(F.H2);
        fq.Sz1 = jnum(F.Sz1); fq.Sz2 = jnum(F.Sz2);
        fs{q} = fq;
    end
    r.fields = fs;
    % standing wave sample at z = -0.31 lambda1 (and SWR / PEC quantities)
    W = em_standing_wave(S, -0.31*S.lambda1);
    r.sw = struct('Eenv', jnum(W.Eenv), 'Henv', jnum(W.Henv), ...
        'swr', jnum(W.swr), 'Js', jnum(W.Js), 'rho_s', jnum(W.rho_s));
    records{k} = r;
end

out = struct('generator', 'em-virtual-lab MATLAB core (ground truth)', ...
    'date', datestr(now, 'yyyy-mm-dd HH:MM'), 'matlab_version', version, ...
    'count', n, 'cases', {records});
txt = jsonencode(out);
fid = fopen(fullfile(webroot, 'tests', 'fixtures', 'matlab_golden.json'), 'w');
fwrite(fid, txt);
fclose(fid);
fprintf('export_golden: wrote %d cases to tests/fixtures/matlab_golden.json\n', n);
end

function cases = buildCases()
cases = {};
% --- the 10 presets, both polarizations -------------------------------
thB = atand(1.5);
presetBase = { ...
    struct('mode','dielectric','pol','TE','theta_i_deg',0,'eps2',2.25), ...
    struct('mode','dielectric','pol','TE','theta_i_deg',45,'eps2',2.25), ...
    struct('mode','dielectric','pol','TM','theta_i_deg',thB,'eps2',2.25), ...
    struct('mode','dielectric','pol','TE','theta_i_deg',60,'eps1',2.25,'eps2',1), ...
    struct('mode','pec','pol','TE','theta_i_deg',0), ...
    struct('mode','pec','pol','TE','theta_i_deg',45), ...
    struct('mode','pec','pol','TM','theta_i_deg',45), ...
    struct('mode','dielectric','pol','TE','theta_i_deg',45,'eps2',4.4,'sigma2',0.02), ...
    struct('mode','dielectric','pol','TM','theta_i_deg',30,'eps2',81,'sigma2',4), ...
    struct('mode','dielectric','pol','TE','theta_i_deg',43.0887,'eps2',2.25,'mu2',4)};
for k = 1:numel(presetBase)
    for pol = {'TE','TM'}
        ov = presetBase{k}; ov.pol = pol{1};
        cases{end+1} = ov; %#ok<AGROW>
    end
end
% --- lossless pairs x angles x polarizations ---------------------------
pairs = {[1 2.25],[2.25 1],[1 9],[1 1.44],[1 4],[4 1],[2.25 2.25],[1 1.21],[3.4 3.4]};
ths = [0 0.5 12.3 30 41.8103 45 55 56.3099 60 60.3 75 78.9 89.9];
for ip = 1:numel(pairs)
    for th = ths
        for pol = {'TE','TM'}
            cases{end+1} = struct('pol',pol{1},'eps1',pairs{ip}(1), ...
                'eps2',pairs{ip}(2),'theta_i_deg',th); %#ok<AGROW>
        end
    end
end
% --- lossy medium 2 -----------------------------------------------------
for s2 = [0.01 0.02 0.5 4 1e3 1e6]
    for e2 = [2.25 4.4 81]
        for th = [0 30 45 70]
            for pol = {'TE','TM'}
                cases{end+1} = struct('pol',pol{1},'eps2',e2,'sigma2',s2, ...
                    'theta_i_deg',th); %#ok<AGROW>
            end
        end
    end
end
% --- lossy medium 1 -----------------------------------------------------
for s1 = [0.05 0.5]
    for th = [0 30 60]
        for pol = {'TE','TM'}
            cases{end+1} = struct('pol',pol{1},'sigma1',s1,'theta_i_deg',th); %#ok<AGROW>
        end
    end
end
% --- magnetic -----------------------------------------------------------
for m2 = [2 4]
    for m1 = [1 2]
        for e2 = [2.25 12]
            for th = [0 10 43.0887 56.31 80]
                for pol = {'TE','TM'}
                    cases{end+1} = struct('pol',pol{1},'mu1',m1,'mu2',m2, ...
                        'eps2',e2,'theta_i_deg',th); %#ok<AGROW>
                end
            end
        end
    end
end
% --- PEC angles ----------------------------------------------------------
for th = [0 22.5 45 60 89.9]
    for pol = {'TE','TM'}
        cases{end+1} = struct('mode','pec','pol',pol{1},'theta_i_deg',th); %#ok<AGROW>
    end
end
% --- frequency extremes with a lossy medium ------------------------------
for fq = [1e6 1.5e10 1e11]
    for pol = {'TE','TM'}
        cases{end+1} = struct('pol',pol{1},'f_Hz',fq,'eps2',4.4,'sigma2',0.02, ...
            'theta_i_deg',45); %#ok<AGROW>
    end
end
% --- eps < 1 (accepted, flagged) -----------------------------------------
for pol = {'TE','TM'}
    cases{end+1} = struct('pol',pol{1},'eps2',0.5,'theta_i_deg',10); %#ok<AGROW>
    cases{end+1} = struct('pol',pol{1},'eps2',1e-3,'theta_i_deg',85); %#ok<AGROW>
end
end

function v = jnum(x)
if isnan(x), v = 'NaN';
elseif isinf(x), if x > 0, v = 'Inf'; else, v = '-Inf'; end
else, v = x;
end
end

function v = jcx(z)
v = struct('re', jnum(real(z)), 'im', jnum(imag(z)));
end

function v = jvec(f)
v = struct('x', jcx(f.x), 'y', jcx(f.y), 'z', jcx(f.z));
end