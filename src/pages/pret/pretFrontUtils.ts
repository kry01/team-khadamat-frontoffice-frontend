import type { CatalogPrestation, ResolvedFormula } from '../../model/pret/pretFrontTypes';

export const ROLE_LABELS_FR: Record<string, string> = {
    ADHERENT: 'Adhérent (Vous)',
    CASE_MANAGER: 'Gestionnaire métier',
    BUSINESS_SUPERVISOR: 'Responsable métier',
    CMR: 'Partenaire CMR',
    DAF_VALIDATOR: 'Finance / DAF',
};

export function formatDh(val: number | string | null | undefined): string {
    if (val === null || val === undefined || val === '') return '—';
    const num = Number(val);
    if (Number.isNaN(num)) return '—';
    return `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(num)} DH`;
}

export function formatDateFr(val: string | null | undefined): string {
    if (!val) return '—';
    const iso = val.slice(0, 10);
    const parts = iso.split('-');
    if (parts.length !== 3) return val;
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function formatDateTimeFr(val: string | null | undefined): string {
    if (!val) return '—';
    const datePart = formatDateFr(val);
    const timePart = val.includes('T') ? val.split('T')[1]?.slice(0, 5) : '';
    return timePart ? `${datePart} à ${timePart}` : datePart;
}

export function getInitials(name?: string | null): string {
    if (!name) return 'AD';
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0] || ''}${parts[parts.length - 1][0] || ''}`.toUpperCase();
}

export function tagKindClass(kind?: string | null): string {
    const k = (kind || '').toLowerCase();
    if (k === 'success') return '';
    if (k === 'warning') return 'warning';
    if (k === 'danger') return 'danger';
    if (k === 'pink') return 'pink';
    if (k === 'navy') return 'navy';
    return 'neutral';
}

export function formatFormulaAmount(formula?: ResolvedFormula | null): string {
    if (!formula) return 'Selon votre profil';
    const mode = (formula.calculationMode || 'RANGE').toUpperCase();
    if (mode === 'FIXED') return formatDh(formula.minAmount);
    if (mode === 'PERCENTAGE') return `${formula.percentageRate ?? 0} % du montant déclaré`;
    if (Number(formula.minAmount) === Number(formula.maxAmount)) return formatDh(formula.minAmount);
    return `${formatDh(formula.minAmount)} — ${formatDh(formula.maxAmount)}`;
}

export function formatFormulaSummaryMeta(item: CatalogPrestation): string {
    const formula = item.resolvedFormula;
    const isDon = (formula?.benefitKind || item.nature) === 'DON';
    if (isDon) return 'Sans remboursement (Don)';
    const parts: string[] = [];
    parts.push(Number(item.annualRate || 0) === 0 ? 'Taux 0 %' : `Taux ${item.annualRate} %`);
    if (formula?.maxMonths) parts.push(`${formula.maxMonths} mois max`);
    else if (formula?.maxYears) parts.push(`${formula.maxYears} ans max`);
    return parts.join(' · ');
}

export interface LocalDraftSummary {
    versionId: number;
    stepIdx: number;
    updatedAt?: number;
}

export function getWizardDraftKey(matricule: number | string, versionId: number | string): string {
    return `pret_wizard_draft_${matricule}_${versionId}`;
}

export function readWizardDraftStep(
    matricule: number | string | null | undefined,
    versionId: number,
    totalSteps?: number
): number | null {
    if (!matricule) return null;
    try {
        const raw = localStorage.getItem(getWizardDraftKey(matricule, versionId));
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (typeof parsed.stepIdx === 'number' && (parsed.stepIdx > 0 || parsed.savedExplicitly)) {
            return Math.min(parsed.stepIdx + 1, totalSteps || parsed.stepIdx + 1);
        }
    } catch {
        // ignore malformed draft
    }
    return null;
}

export function listSavedDrafts(
    matricule: number | string | null | undefined,
    catalog: CatalogPrestation[]
): LocalDraftSummary[] {
    if (!matricule) return [];
    const results: LocalDraftSummary[] = [];
    for (const item of catalog) {
        if (item.activeRequestId) continue;
        try {
            const raw = localStorage.getItem(getWizardDraftKey(matricule, item.versionId));
            if (!raw) continue;
            const parsed = JSON.parse(raw);
            if (typeof parsed.stepIdx === 'number' && (parsed.stepIdx > 0 || parsed.savedExplicitly)) {
                results.push({
                    versionId: item.versionId,
                    stepIdx: parsed.stepIdx,
                    updatedAt: parsed.updatedAt,
                });
            }
        } catch {
            // ignore
        }
    }
    return results;
}

export function clearWizardDraft(matricule: number | string | null | undefined, versionId: number): void {
    if (!matricule) return;
    try {
        localStorage.removeItem(getWizardDraftKey(matricule, versionId));
    } catch {
        // ignore
    }
}

export function mapAdvantageIcon(iconName?: string | null): 'check' | 'wallet' | 'shield' | 'calendar' | 'chart' | 'file' {
    const key = (iconName || '').toLowerCase();
    if (key.includes('wallet') || key.includes('money') || key.includes('cash')) return 'wallet';
    if (key.includes('shield') || key.includes('lock') || key.includes('safe')) return 'shield';
    if (key.includes('cal') || key.includes('time') || key.includes('clock')) return 'calendar';
    if (key.includes('chart') || key.includes('rate') || key.includes('sim')) return 'chart';
    if (key.includes('doc') || key.includes('file')) return 'file';
    return 'check';
}

export function repaymentModeLabel(mode?: string | null): string {
    const m = (mode || '').toUpperCase();
    if (m === 'SALAIRE') return 'Prélèvement sur Salaire';
    if (m === 'PENSION') return 'Prélèvement sur Pension';
    if (m === 'PRIME') return 'Prélèvement sur Prime';
    if (m === 'NONE') return 'Aucun remboursement (Don)';
    return mode || '—';
}

export function frequencyLabel(freq?: string | null): string {
    const f = (freq || '').toUpperCase();
    if (f === 'MONTHLY') return 'Mensuel (12 échéances/an)';
    if (f === 'BIMONTHLY') return 'Bimestriel (6 échéances/an)';
    return freq || '—';
}

const SESSION_VERSION_KEY = 'pret_fo_selected_version_id';
const SESSION_DEMANDE_KEY = 'pret_fo_selected_demande_id';

export function saveSelectedVersionId(versionId: number | string | null | undefined): void {
    if (versionId === null || versionId === undefined || versionId === '') return;
    try {
        sessionStorage.setItem(SESSION_VERSION_KEY, String(versionId));
    } catch {
        // ignore storage errors
    }
}

export function resolveSelectedVersionId(stateVersionId: unknown): number | null {
    if (stateVersionId !== null && stateVersionId !== undefined && stateVersionId !== '') {
        const num = Number(stateVersionId);
        if (!Number.isNaN(num) && num > 0) {
            saveSelectedVersionId(num);
            return num;
        }
    }
    try {
        const stored = sessionStorage.getItem(SESSION_VERSION_KEY);
        if (stored) {
            const num = Number(stored);
            if (!Number.isNaN(num) && num > 0) return num;
        }
    } catch {
        // ignore storage errors
    }
    return null;
}

export function saveSelectedDemandeId(demandeId: number | string | null | undefined): void {
    if (demandeId === null || demandeId === undefined || demandeId === '') return;
    try {
        sessionStorage.setItem(SESSION_DEMANDE_KEY, String(demandeId));
    } catch {
        // ignore storage errors
    }
}

export function resolveSelectedDemandeId(stateDemandeId: unknown): number | null {
    if (stateDemandeId !== null && stateDemandeId !== undefined && stateDemandeId !== '') {
        const num = Number(stateDemandeId);
        if (!Number.isNaN(num) && num > 0) {
            saveSelectedDemandeId(num);
            return num;
        }
    }
    try {
        const stored = sessionStorage.getItem(SESSION_DEMANDE_KEY);
        if (stored) {
            const num = Number(stored);
            if (!Number.isNaN(num) && num > 0) return num;
        }
    } catch {
        // ignore storage errors
    }
    return null;
}
