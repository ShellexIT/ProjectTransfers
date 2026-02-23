import { api, extractErrorMessage } from "./authApi";

export async function updateProfile(data: {
    jobTitle: string;
    department: string;
    avatarFile?: File | null;
    removeAvatar?: boolean;
}) {
    try {
        const form = new FormData();
        form.append("jobTitle", data.jobTitle);
        form.append("department", data.department);
        if (data.avatarFile) 
            form.append("avatar", data.avatarFile);
        if (data.removeAvatar) 
            form.append("removeAvatar", "true");

        const res = await api.put("/api/profile/", form, {
            headers: { "Content-Type": "multipart/form-data" },
        });
        return res.data.profile ?? res.data.user ?? res.data;
    } catch (error: unknown) {
    const message = extractErrorMessage(error, "Failed to update profile.");
    throw new Error(message);
  }
}

export async function fetchAvatar(bustCache = false): Promise<string> {
    const url = bustCache
        ? `/api/profile/avatar?t=${Date.now()}`
        : "/api/profile/avatar";

    const res = await api.get(url, {
        responseType: "blob",
    });
    return URL.createObjectURL(res.data);
}


export async function getProfile(){
    const res = await api.get("/api/profile/");
    return res.data.profile;
}