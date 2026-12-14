import type { ApplicationType } from "./company";

export type CreateApplicationInput = {
    applicationLabel: string;
    applicationType: ApplicationType;
    positionName: string | null;
    appliedOn: string;
    memo: string | null;
};