import apiClient from "./api";

export const TemplateApi = {
    getAllTemplates: () => apiClient.get('/templates'),
    getTemplateById: (id: number) => apiClient.get(`/templates/${id}`),
    createTemplate: (data: any) => apiClient.post('/templates', data),
    getTemplateImageUrl: (id: number) => apiClient.get(`templates/${id}/image/url`),
};
export default TemplateApi;