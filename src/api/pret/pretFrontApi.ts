import apiClient from '../api';
import type {
    AmortizationPreview,
    CatalogDetail,
    CatalogPrestation,
    MemberDemandeDetail,
    MemberDemandeSummary,
    MemberProfile,
    SubmitDemandePayload,
    UploadedFileResponse,
} from '../../model/pret/pretFrontTypes';

const BASE = '/pret/frontoffice';

export function extractFrontPretError(err: any): string {
    return (
        err?.response?.data?.message ||
        err?.response?.data?.error ||
        (typeof err?.response?.data === 'string' ? err.response.data : null) ||
        err?.message ||
        'Une erreur inattendue est survenue.'
    );
}

export const pretFrontApi = {
    async getProfile(): Promise<MemberProfile> {
        const res = await apiClient.get<MemberProfile>(`${BASE}/me`);
        return res.data;
    },

    async getCatalog(): Promise<CatalogPrestation[]> {
        const res = await apiClient.get<CatalogPrestation[]>(`${BASE}/catalog`);
        return res.data;
    },

    async getCatalogDetail(versionId: number): Promise<CatalogDetail> {
        const res = await apiClient.get<CatalogDetail>(`${BASE}/catalog/${versionId}`);
        return res.data;
    },

    async simulate(payload: {
        versionId: number;
        rangeId?: number | null;
        requestedAmount?: number | null;
        declaredBaseAmount?: number | null;
        instalments?: number | null;
        repaymentMode?: string | null;
    }): Promise<AmortizationPreview> {
        const res = await apiClient.post<AmortizationPreview>(`${BASE}/simulate`, payload);
        return res.data;
    },

    async uploadFile(file: File): Promise<UploadedFileResponse> {
        const form = new FormData();
        form.append('file', file);
        const res = await apiClient.post<UploadedFileResponse>(`${BASE}/files`, form, {
            headers: { 'Content-Type': 'multipart/form-data' },
        });
        return res.data;
    },

    async submitDemande(payload: SubmitDemandePayload): Promise<MemberDemandeDetail> {
        const res = await apiClient.post<MemberDemandeDetail>(`${BASE}/demandes`, payload);
        return res.data;
    },

    async listMyDemandes(): Promise<MemberDemandeSummary[]> {
        const res = await apiClient.get<MemberDemandeSummary[]>(`${BASE}/demandes`);
        return res.data;
    },

    async getMyDemandeDetail(demandeId: number): Promise<MemberDemandeDetail> {
        const res = await apiClient.get<MemberDemandeDetail>(`${BASE}/demandes/${demandeId}`);
        return res.data;
    },

    async rescanDocument(
        demandeId: number,
        requiredDocumentId: number | null | undefined,
        file: File,
        comment?: string,
        demandeDocumentId?: number | null
    ): Promise<MemberDemandeDetail> {
        const form = new FormData();
        if (requiredDocumentId != null) {
            form.append('requiredDocumentId', String(requiredDocumentId));
        }
        if (demandeDocumentId != null) {
            form.append('demandeDocumentId', String(demandeDocumentId));
        }
        form.append('file', file);
        if (comment) form.append('comment', comment);
        const res = await apiClient.post<MemberDemandeDetail>(
            `${BASE}/demandes/${demandeId}/rescan`,
            form,
            { headers: { 'Content-Type': 'multipart/form-data' } }
        );
        return res.data;
    },

    async withdrawDemande(demandeId: number, reason?: string): Promise<MemberDemandeDetail> {
        const res = await apiClient.post<MemberDemandeDetail>(`${BASE}/demandes/${demandeId}/withdraw`, {
            reason: reason || null,
        });
        return res.data;
    },

    async downloadOwnFile(fileId: number, fileName?: string): Promise<void> {
        const res = await apiClient.get(`${BASE}/files/${fileId}`, { responseType: 'blob' });
        const headerType = res.headers?.['content-type'] || res.data?.type || '';
        const mimeType =
            headerType && headerType !== 'application/octet-stream'
                ? headerType
                : fileName?.toLowerCase().endsWith('.pdf')
                ? 'application/pdf'
                : headerType || 'application/pdf';
        const blob = new Blob([res.data], { type: mimeType });
        const blobUrl = window.URL.createObjectURL(blob);
        const win = window.open(blobUrl, '_blank', 'noopener,noreferrer');
        if (!win) {
            const link = document.createElement('a');
            link.href = blobUrl;
            link.target = '_blank';
            link.rel = 'noopener noreferrer';
            document.body.appendChild(link);
            link.click();
            link.remove();
        }
        setTimeout(() => window.URL.revokeObjectURL(blobUrl), 60000);
    },
};
