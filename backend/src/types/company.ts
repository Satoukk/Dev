export type ApplicationType =
    | "main"
    | "internship"
    | "other";

export type InitialApplication = {
    applicationLabel: string;
    applicationType: ApplicationType;
    appliedOn: string;
};

export type CreateCompanyInput = {
    name: string;
    characterId: string;
    roomCode: string | null;
    websiteUrl: string | null;
    industry: string | null;
    jobType: string | null;
    memo: string | null;
    initialApplication?: InitialApplication;
};