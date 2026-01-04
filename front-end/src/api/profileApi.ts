import { api, extractErrorMessage } from "./authApi";

export async function updateProfile(data: {
    phone: string;
    jobTitle: string;
    department: string;
    avatarFile?: File | null;
}) {
    try {
        const form = new FormData();
        form.append("phone", data.phone);
        form.append("jobTitle", data.jobTitle);
        form.append("department", data.department);
        if (data.avatarFile) 
            form.append("avatar", data.avatarFile);

        const res = await api.put("/api/profile/", form, {
            headers: { "Content-Type": "multipart/form-data" },
        });
        return res.data.profile ?? res.data.user ?? res.data;
    } catch (error: unknown) {
    const message = extractErrorMessage(error, "Failed to update profile.");
    throw new Error(message);
  }
}

export async function fetchAvatar(): Promise<string> {
    const res = await api.get("/api/profile/avatar", {
        responseType: "blob",
    });
    return URL.createObjectURL(res.data);
}


export async function getProfile(){
    const res = await api.get("/api/profile/");
    return res.data.profile;
}