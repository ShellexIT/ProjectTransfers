export const formatBytes = (bytes: number): string => {
    if (bytes === 0) return "0 B";
    const k = 1024;
    const sizes = ["B", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Number.parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
};

export const getFileTypeFromMime = (mimeType: string): string => {
    const mime = (mimeType || '').toLowerCase();
    if (mime.includes('csv')) return 'csv';
    if (mime.includes('ms-excel')) return 'xls';
    if (mime.includes('spreadsheetml')) return 'xlsx';
    if (mime.includes('pdf')) return 'pdf';
    return 'docx';
};

export const extractApiError = (err: unknown): { title: string; message: string } => {
    if (err && typeof err === 'object' && 'response' in err) {
        const axiosErr = err as any;
        const data = axiosErr.response?.data;
        const status = axiosErr.response?.status;

        if (status === 507 || data?.errorCode === 'DOCUMENT_LIMIT_REACHED') {
            return {
                title: 'Document Limit Reached',
                message: data?.message || 'You have reached the maximum number of documents allowed. Please delete some documents before creating new ones.'
            };
        }
        if (status === 413 || data?.errorCode === 'FILE_TOO_LARGE') {
            return {
                title: 'File Too Large',
                message: data?.message || 'The file you are trying to upload exceeds the maximum allowed upload size.'
            };
        }
        if (data?.message) {
            return { title: 'Error', message: data.message };
        }
    }
    const msg = err instanceof Error ? err.message : 'An unexpected error occurred.';
    return { title: 'Error', message: msg };
};