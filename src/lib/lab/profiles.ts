/** Made-up health profiles for testing the conflict check. Fictional, never a real person. */
export const LAB_PROFILES = {
  none: null,
  penicillin: "- Age: 30\n- Allergies: Penicillin",
  asthma: "- Age: 45\n- Conditions: asthma",
} as const;
export type LabProfile = keyof typeof LAB_PROFILES;
