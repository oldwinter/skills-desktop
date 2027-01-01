import { z } from "zod";

import {
  HARNESS_REGISTRY_DIGEST,
  HARNESS_REGISTRY_VERSION,
  MAX_SOURCE_CANDIDATES,
  mutationIntentSchema,
  normalizeHarnessIds,
  PUBLICATION_MAX_BRANCH_LENGTH,
  PUBLICATION_MAX_REMOTE_LENGTH,
  publicationPlanV1Schema,
  publicationRemoteSchema,
  SKILLS_DIALECT_ID,
  SOURCE_FAMILIES,
  sourceDescriptorV1Schema,
  STUDIO_MAX_DRAFT_TEXT_LENGTH,
  studioPreviewSchema,
  studioValidationSchema,
  WELL_KNOWN_LIMITS,
} from "@skills-desktop/skills-runtime";

import {
  preferencesPatchSchema,
  publicPreferencesSchema,
  type PreferencesPatch,
} from "./preferences.js";

export const WORKSPACE_PROTOCOL_VERSION = 2 as const;

export const rendererErrorCodeSchema = z.enum([
  "branch_unsupported",
  "cancelled",
  "cli_incompatible",
  "conflicting_inventory_entry",
  "duplicate_inventory_entry",
  "export_invalid",
  "git_unavailable",
  "host_key_changed",
  "host_trust_invalid",
  "host_trust_required",
  "internal_error",
  "confirmation_expired",
  "confirmation_invalid",
  "invalid_inventory",
  "invalid_intent",
  "invalid_request",
  "inventory_too_large",
  "mutation_conflict",
  "mutation_ineligible",
  "persist_failed",
  "process_failed",
  "publication_drift",
  "publication_guarded",
  "publication_invalid",
  "publication_unavailable",
  "remote_protocol_mismatch",
  "remote_protocol_violation",
  "remote_runtime_unavailable",
  "remote_unreachable",
  "remote_unsupported",
  "package_import_unavailable",
  "reconciliation_required",
  "reconciliation_wait",
  "review_expired",
  "review_invalid",
  "skillpack_invalid",
  "source_inspection_incompatible",
  "source_inspection_stale",
  "source_unavailable",
  "source_unsupported",
  "stale_inventory",
  "studio_draft_conflict",
  "studio_draft_invalid",
  "studio_export_failed",
  "studio_grant_invalid",
  "studio_unavailable",
  "studio_validation_failed",
  "ssh_config_invalid",
  "target_not_found",
  "target_unavailable",
  "transport_failed",
  "transport_lost",
  "transport_unavailable",
  "unauthorized",
  "unsupported_schema",
]);

export const rendererErrorSchema = z
  .object({
    code: rendererErrorCodeSchema,
    effects: z.enum(["none", "possible", "confirmed"]),
    message: z.string().min(1).max(512),
    phase: z.string().min(1).max(64),
    retryable: z.boolean(),
  })
  .strict();

export const targetIdSchema = z.string().uuid();

export const harnessIdsSchema = z
  .array(z.string().min(1).max(128))
  .min(1)
  .max(77)
  .superRefine((harnessIds, context) => {
    const normalized = normalizeHarnessIds(harnessIds);
    if (
      !normalized.ok ||
      JSON.stringify(normalized.value) !== JSON.stringify(harnessIds)
    ) {
      context.addIssue({
        code: "custom",
        message: "Harness IDs must be unique and in registry order.",
      });
    }
  });

export const durableTargetDefinitionSchema = z
  .object({
    connectionReference: z.string().min(1).max(256).nullable(),
    dialectId: z.literal(SKILLS_DIALECT_ID),
    executionBindingDigest: z
      .string()
      .regex(/^[a-f0-9]{64}$/)
      .nullable(),
    generation: z.number().int().positive(),
    harnessIds: harnessIdsSchema,
    id: targetIdSchema,
    kind: z.enum(["local", "ssh"]),
    label: z.string().min(1).max(256),
    registryDigest: z.literal(HARNESS_REGISTRY_DIGEST),
    registryVersion: z.literal(HARNESS_REGISTRY_VERSION),
    workspace: z.string().min(1).max(4_096),
  })
  .strict()
  .superRefine((target, context) => {
    if (
      (target.kind === "local" && target.connectionReference !== null) ||
      (target.kind === "ssh" && target.connectionReference === null) ||
      (target.kind === "local" && target.executionBindingDigest !== null)
    ) {
      context.addIssue({
        code: "custom",
        message: "Target kind and connection reference do not match.",
      });
    }
  });

export const targetDefinitionSchema = durableTargetDefinitionSchema.safeExtend({
  workspaceLabel: z.string().min(1).max(512),
});

export const blockedTargetDefinitionSchema = z
  .object({
    generation: z.number().int().nonnegative(),
    id: targetIdSchema,
    label: z.string().min(1).max(256),
    legacyHarness: z.string().min(1).max(128),
    reason: z.literal("unsupported_harness"),
  })
  .strict();

export const targetDraftSchema = z
  .object({
    connectionReference: z.string().min(1).max(256).nullable(),
    harnessIds: harnessIdsSchema,
    kind: z.enum(["local", "ssh"]),
    label: z.string().min(1).max(256),
    workspace: z.string().min(1).max(4_096),
  })
  .strict()
  .superRefine((target, context) => {
    if (
      (target.kind === "local" && target.connectionReference !== null) ||
      (target.kind === "ssh" && target.connectionReference === null)
    ) {
      context.addIssue({
        code: "custom",
        message: "Target kind and connection reference do not match.",
      });
    }
  });

const unknownEvidenceSchema = z
  .object({ status: z.literal("unknown") })
  .strict();
const knownEvidenceSchema = z
  .object({
    authority: z.string().min(1).max(256),
    kind: z.string().min(1).max(128),
    status: z.literal("known"),
    value: z.string().min(1).max(2_048),
  })
  .strict();
export const inventoryEvidenceSchema = z.discriminatedUnion("status", [
  unknownEvidenceSchema,
  knownEvidenceSchema,
]);

export const publicInventoryEntrySchema = z
  .object({
    agents: z.array(z.string().min(1).max(128)).max(256),
    contentFingerprint: inventoryEvidenceSchema,
    declaredSource: z
      .object({
        source: z.string().min(1).max(2_048).nullable(),
        sourceType: z.string().min(1).max(128).nullable(),
      })
      .strict(),
    name: z.string().min(1).max(256),
    revision: inventoryEvidenceSchema,
    scope: z.enum(["global", "project"]),
  })
  .strict();

export const publicInventoryStateSchema = z
  .object({
    activeOperationId: z.string().min(1).max(256).nullable(),
    cliVersion: z.literal("1.5.23").nullable(),
    entries: z.array(publicInventoryEntrySchema).max(10_000),
    freshness: z.enum(["fresh", "none", "stale"]),
    lastError: rendererErrorSchema.nullable(),
    observedAt: z.string().datetime({ offset: true }).nullable(),
    persistenceWarning: rendererErrorSchema.nullable(),
    phase: z.enum(["cancelled", "error", "loading", "ready"]),
  })
  .strict();

export const commandPlanHarnessEffectSchema = z.discriminatedUnion("kind", [
  z.object({ harnessIds: harnessIdsSchema, kind: z.literal("bound") }).strict(),
  z
    .object({
      kind: z.literal("cli-unscoped"),
      targetHarnessIds: harnessIdsSchema,
    })
    .strict(),
]);

export type CommandPlanHarnessEffect = z.infer<
  typeof commandPlanHarnessEffectSchema
>;

const inspectionDigestSchema = z.string().regex(/^[a-f0-9]{64}$/);

/**
 * ADR 0015: the reviewed add source. The legacy GitHub shape is unchanged so
 * shipped plans stay valid; inspected sources expose the exact descriptor
 * text, its family, whether it is mutable, and the inspection binding.
 */
export const commandPlanSourceSchema = z.discriminatedUnion("sourceType", [
  z
    .object({
      revision: z
        .string()
        .regex(/^[a-f0-9]{40}$/)
        .optional(),
      source: z.string().min(1).max(256),
      sourceType: z.literal("github"),
    })
    .strict(),
  z
    .object({
      family: z.enum(SOURCE_FAMILIES),
      inspectionDigest: inspectionDigestSchema,
      inspectionId: z.string().min(1).max(256),
      mutability: z.enum(["mutable", "pinned"]),
      ref: z.string().min(1).max(256).nullable(),
      source: z.string().min(1).max(2_048),
      sourceType: z.literal("inspected"),
    })
    .strict(),
]);

export type CommandPlanSource = z.infer<typeof commandPlanSourceSchema>;

/**
 * Remove and update plans list the Fresh Inventory rows the names can affect.
 * Per ADR 0009, raw CLI-reported filesystem paths remain private inside main
 * (bound into the Prepared Mutation digest) and never cross the IPC boundary.
 * Add plans omit the field so older plans stay valid.
 */
export const commandPlanAffectedSkillSchema = z
  .object({
    name: z.string().min(1).max(256),
    revision: inventoryEvidenceSchema,
    scope: z.enum(["global", "project"]),
  })
  .strict();

export const commandPlanSchema = z
  .object({
    affectedSkills: z
      .array(commandPlanAffectedSkillSchema)
      .min(1)
      .max(5_000)
      .optional(),
    harness: z.string().min(1).max(128),
    harnessEffect: commandPlanHarnessEffectSchema.optional(),
    harnessIds: harnessIdsSchema.optional(),
    names: z.array(z.string().min(1).max(256)).min(1).max(128),
    operation: z.enum(["add", "remove", "update"]),
    preview: z.string().min(1).max(16_384),
    schemaVersion: z.literal(1),
    scope: z.enum(["global", "project"]),
    source: commandPlanSourceSchema.nullable(),
    targetId: targetIdSchema,
    timeoutMs: z.number().int().positive().max(600_000),
  })
  .strict();

export const publicMutationOutcomeSchema = z
  .object({
    effects: z
      .object({
        status: z.enum([
          "content-unverified",
          "not-observed",
          "possible",
          "verified",
        ]),
      })
      .strict(),
    process: z
      .object({
        disposition: z.enum(["cancelled", "completed", "failed", "timed-out"]),
        exitCode: z.number().int().nullable(),
        termination: z.enum(["known", "unknown"]),
      })
      .strict(),
  })
  .strict();

export const publicSourceCandidateSchema = z
  .object({
    description: z.string().min(1).max(4_096),
    group: z.string().min(1).max(256).nullable(),
    name: z.string().min(1).max(256),
  })
  .strict();

/**
 * ADR 0015: the public projection of one read-only Source Inspection for the
 * active Target. It is session evidence only: never persisted, cleared when
 * the Target or its Generation changes, and carrying no mutation authority.
 * The renderer echoes `descriptor`, `inspectionId`, and `digest` back inside
 * an inspected add intent; main revalidates them before planning and again
 * before Guard creation.
 */
export const publicSourceInspectionSchema = z
  .object({
    candidates: z.array(publicSourceCandidateSchema).max(MAX_SOURCE_CANDIDATES),
    descriptor: sourceDescriptorV1Schema,
    digest: inspectionDigestSchema,
    inspectedAt: z.string().datetime({ offset: true }),
    inspectionId: z.string().min(1).max(256),
    targetGeneration: z.number().int().positive(),
    targetId: targetIdSchema,
  })
  .strict();

export const publicSourceInspectionStateSchema = z
  .object({
    activeOperationId: z.string().min(1).max(256).nullable(),
    inspection: publicSourceInspectionSchema.nullable(),
    lastError: rendererErrorSchema.nullable(),
    phase: z.enum(["failed", "idle", "inspecting", "ready"]),
  })
  .strict();

export type PublicSourceCandidate = z.infer<typeof publicSourceCandidateSchema>;
export type PublicSourceInspection = z.infer<
  typeof publicSourceInspectionSchema
>;
export type PublicSourceInspectionState = z.infer<
  typeof publicSourceInspectionStateSchema
>;

export const publicMutationStateSchema = z
  .object({
    activeOperationId: z.string().min(1).max(256).nullable(),
    commandPlan: commandPlanSchema.nullable(),
    lastError: rendererErrorSchema.nullable(),
    outcome: publicMutationOutcomeSchema.nullable(),
    phase: z.enum([
      "failed",
      "idle",
      "planned",
      "reconciliation-required",
      "reviewing",
      "running",
      "succeeded",
    ]),
    reconciliationDeadline: z.string().datetime({ offset: true }).nullable(),
  })
  .strict();

const comparisonSideSchema = z
  .object({
    entries: z.array(publicInventoryEntrySchema).max(16),
    freshness: z.enum(["fresh", "none", "stale"]),
    harnessAvailability: z.enum(["absent", "available", "unavailable"]),
  })
  .strict();

export const publicComparisonSchema = z
  .object({
    id: z.string().min(1).max(256),
    leftFreshness: z.enum(["fresh", "none", "stale"]),
    leftTargetId: targetIdSchema,
    rightFreshness: z.enum(["fresh", "none", "stale"]),
    rightTargetId: targetIdSchema,
    rows: z
      .array(
        z
          .object({
            dimensions: z
              .object({
                contentFingerprint: z.enum([
                  "drift",
                  "matched",
                  "not-applicable",
                  "unknown",
                ]),
                declaredSource: z.enum([
                  "matched",
                  "mismatch",
                  "not-applicable",
                  "unknown",
                ]),
                presence: z.enum(["both", "left-only", "right-only"]),
                revision: z.enum([
                  "drift",
                  "matched",
                  "not-applicable",
                  "unknown",
                ]),
              })
              .strict(),
            key: z.string().min(1).max(256),
            left: comparisonSideSchema,
            right: comparisonSideSchema,
            summary: z.enum([
              "matched",
              "missing",
              "source-mismatch",
              "unknown-evidence",
              "version-drift",
            ]),
          })
          .strict(),
      )
      .max(5_000),
  })
  .strict();

const collectionAssessmentEntrySchema = z
  .object({
    inRelease: z.boolean(),
    name: z.string().min(1).max(256),
    selectable: z.boolean(),
    selectionModes: z.array(z.enum(["add", "reapply"])).max(2),
    status: z.enum([
      "incompatible",
      "missing",
      "present-content-unknown",
      "removal-candidate",
      "source-conflict",
      "unchanged",
    ]),
  })
  .strict();

const collectionAssessmentSchema = z
  .object({
    compatibility: z.enum(["compatible", "incompatible"]),
    entries: z.array(collectionAssessmentEntrySchema).max(256),
    inventoryFreshness: z.enum(["fresh", "none", "stale"]),
    scope: z.enum(["global", "project"]),
    targetGeneration: z.number().int().positive(),
    targetId: targetIdSchema,
  })
  .strict();

const collectionCompatibilitySchema = z
  .object({
    cliVersion: z.literal("1.5.23"),
    harnesses: z.array(z.string().min(1).max(128)).max(64),
    platforms: z.array(z.enum(["darwin", "linux", "win32"])).max(3),
    requiredCapabilities: z.array(z.enum(["local", "ssh"])).max(2),
  })
  .strict();

const collectionReceiptSchema = z
  .object({
    author: z.string().min(1).max(256),
    manifestDigest: z.string().regex(/^sha256:[a-f0-9]{64}$/),
    reviewLocation: z.string().url().max(2_048).nullable(),
    reviewPolicy: z.literal("official-collection-v1"),
    reviewedAt: z.string().datetime({ offset: true }).nullable(),
    reviewer: z.string().min(1).max(256).nullable(),
    schemaVersion: z.literal(1),
    status: z.enum(["approved", "pending"]),
  })
  .strict();

const publicCollectionReleaseSchema = z
  .object({
    assessments: z.array(collectionAssessmentSchema).length(2),
    blockers: z.array(z.string().min(1).max(512)).max(8),
    collectionId: z.string().min(1).max(128),
    compatibility: collectionCompatibilitySchema,
    description: z.string().min(1).max(1_024),
    executable: z.boolean(),
    manifestDigest: z.string().regex(/^sha256:[a-f0-9]{64}$/),
    receipt: collectionReceiptSchema,
    releaseNumber: z.number().int().positive(),
    skills: z.array(z.string().min(1).max(256)).max(128),
    source: z
      .object({
        repository: z.string().min(3).max(256),
        repositoryUrl: z.string().url().max(512),
        reviewedRevision: z.string().regex(/^[a-f0-9]{40}$/),
        sourceType: z.literal("github"),
      })
      .strict(),
    status: z.enum(["active", "deprecated", "revoked"]),
    supersedesDigest: z
      .string()
      .regex(/^sha256:[a-f0-9]{64}$/)
      .nullable(),
    title: z.string().min(1).max(256),
  })
  .strict();

export const collectionAcknowledgementSchema = z
  .object({
    acknowledgedAt: z.string().datetime({ offset: true }),
    collectionId: z.string().min(1).max(128),
    kind: z.enum(["release", "delta"]),
    manifestDigest: z.string().regex(/^sha256:[a-f0-9]{64}$/),
    releaseNumber: z.number().int().positive(),
  })
  .strict();

const collectionSelectionSchema = z
  .object({
    mode: z.enum(["add", "reapply"]),
    name: z.string().min(1).max(256),
  })
  .strict();

const officialReleaseEvidenceSchema = z
  .object({
    compatibility: collectionCompatibilitySchema,
    receipt: collectionReceiptSchema,
    status: z.enum(["active", "deprecated", "revoked"]),
  })
  .strict();

const packageCompatibilitySchema = z
  .object({
    dialectId: z.literal(SKILLS_DIALECT_ID),
    harnessIds: z.array(z.string().min(1).max(128)).min(1).max(77),
  })
  .strict();

/**
 * ADR 0017: an Imported Package never carries an Official receipt. Its
 * evidence is the canonical `.skillpack` digest and when it was imported, so
 * Trusted Review can name the origin without impersonating Official trust.
 */
const importedReleaseEvidenceSchema = z
  .object({
    compatibility: packageCompatibilitySchema,
    documentDigest: z.string().regex(/^sha256:[a-f0-9]{64}$/),
    importedAt: z.string().datetime({ offset: true }),
    origin: z.literal("imported"),
  })
  .strict();

const collectionReleaseEvidenceSchema = z.union([
  officialReleaseEvidenceSchema,
  importedReleaseEvidenceSchema,
]);

/** Imported Packages may pin no revision; Official releases always do. */
const collectionPlanSourceSchema = z
  .object({
    repository: z.string().min(3).max(256),
    reviewedRevision: z
      .string()
      .regex(/^[a-f0-9]{40}$/)
      .nullable(),
  })
  .strict();

export const packageOriginSchema = z.enum(["official", "imported"]);

const publicSingleTargetCollectionPlanSchema = z
  .object({
    assessmentDigest: z.string().regex(/^sha256:[a-f0-9]{64}$/),
    childCommandPlan: commandPlanSchema,
    childPreparedDigest: z.string().regex(/^[a-f0-9]{64}$/),
    collectionId: z.string().min(1).max(128),
    expiresAt: z.string().datetime({ offset: true }),
    id: z.string().min(1).max(256),
    inventoryDigest: z.string().regex(/^sha256:[a-f0-9]{64}$/),
    manifestDigest: z.string().regex(/^sha256:[a-f0-9]{64}$/),
    order: z
      .array(
        z
          .object({
            names: z.array(z.string().min(1).max(256)).min(1).max(128),
            position: z.number().int().positive(),
            targetId: targetIdSchema,
          })
          .strict(),
      )
      .length(1),
    releaseEvidence: collectionReleaseEvidenceSchema,
    releaseNumber: z.number().int().positive(),
    reviewDigest: z.string().regex(/^sha256:[a-f0-9]{64}$/),
    schemaVersion: z.literal(1),
    scope: z.enum(["global", "project"]),
    selections: z.array(collectionSelectionSchema).min(1).max(128),
    source: collectionPlanSourceSchema,
    targetGeneration: z.number().int().positive(),
    targetId: targetIdSchema,
  })
  .strict();

const publicMultiTargetCollectionPlanSchema = z
  .object({
    children: z
      .array(
        z
          .object({
            assessmentDigest: z.string().regex(/^sha256:[a-f0-9]{64}$/),
            bindingDigest: z.string().regex(/^sha256:[a-f0-9]{64}$/),
            commandPlan: commandPlanSchema,
            inventoryDigest: z.string().regex(/^sha256:[a-f0-9]{64}$/),
            position: z.number().int().positive(),
            preparedDigest: z.string().regex(/^[a-f0-9]{64}$/),
            scope: z.enum(["global", "project"]),
            selections: z.array(collectionSelectionSchema).min(1).max(128),
            target: targetDefinitionSchema,
          })
          .strict(),
      )
      .min(1)
      .max(128),
    collectionId: z.string().min(1).max(128),
    expiresAt: z.string().datetime({ offset: true }),
    id: z.string().min(1).max(256),
    manifestDigest: z.string().regex(/^sha256:[a-f0-9]{64}$/),
    order: z
      .array(
        z
          .object({
            names: z.array(z.string().min(1).max(256)).min(1).max(128),
            position: z.number().int().positive(),
            scope: z.enum(["global", "project"]),
            targetId: targetIdSchema,
          })
          .strict(),
      )
      .min(1)
      .max(128),
    releaseEvidence: collectionReleaseEvidenceSchema,
    releaseNumber: z.number().int().positive(),
    reviewDigest: z.string().regex(/^sha256:[a-f0-9]{64}$/),
    schemaVersion: z.literal(2),
    source: collectionPlanSourceSchema,
  })
  .strict()
  .superRefine((plan, context) => {
    const targetIds = plan.children.map(({ target }) => target.id);
    const childrenMatchOrder =
      plan.children.length === plan.order.length &&
      plan.children.every((child, index) => {
        const order = plan.order[index];
        const names = child.selections.map(({ name }) => name);
        return (
          order !== undefined &&
          order.position === child.position &&
          order.scope === child.scope &&
          order.targetId === child.target.id &&
          JSON.stringify(order.names) === JSON.stringify(names) &&
          child.commandPlan.operation === "add" &&
          child.commandPlan.scope === child.scope &&
          child.commandPlan.targetId === child.target.id &&
          JSON.stringify(child.commandPlan.names) === JSON.stringify(names) &&
          new Set(names).size === names.length
        );
      });
    if (
      new Set(targetIds).size !== targetIds.length ||
      plan.children.some((child, index) => child.position !== index + 1) ||
      plan.order.some((child, index) => child.position !== index + 1) ||
      !childrenMatchOrder
    ) {
      context.addIssue({
        code: "custom",
        message:
          "Collection children, selections, Command Plans, and stable order must agree.",
      });
    }
  });

export const publicCollectionPlanSchema = z.union([
  publicSingleTargetCollectionPlanSchema,
  publicMultiTargetCollectionPlanSchema,
]);

const publicCollectionExecutionSchema = z
  .object({
    children: z
      .array(
        z
          .object({
            error: rendererErrorSchema.nullable(),
            outcome: publicMutationOutcomeSchema.nullable(),
            position: z.number().int().positive(),
            scope: z.enum(["global", "project"]),
            skills: z
              .array(
                z
                  .object({
                    effects: z
                      .enum([
                        "content-unverified",
                        "not-observed",
                        "possible",
                        "verified",
                      ])
                      .nullable(),
                    mode: z.enum(["add", "reapply"]),
                    name: z.string().min(1).max(256),
                    status: z.enum([
                      "completed",
                      "failed",
                      "pending",
                      "running",
                      "stopped",
                    ]),
                  })
                  .strict(),
              )
              .min(1)
              .max(128),
            status: z.enum([
              "completed",
              "failed",
              "pending",
              "reconciliation-required",
              "running",
              "stopped",
            ]),
            target: targetDefinitionSchema,
          })
          .strict(),
      )
      .min(1)
      .max(128),
    collectionId: z.string().min(1).max(128),
    id: z.string().min(1).max(256),
    manifestDigest: z.string().regex(/^sha256:[a-f0-9]{64}$/),
    phase: z.enum(["completed", "running", "stopped"]),
    reviewDigest: z.string().regex(/^sha256:[a-f0-9]{64}$/),
    semantics: z.literal("non-transactional"),
  })
  .strict();

const packageDeltaSchema = z
  .object({
    fromRelease: z.number().int().positive(),
    kind: z.enum(["downgrade", "upgrade"]),
    recordedAt: z.string().datetime({ offset: true }),
    toRelease: z.number().int().positive(),
  })
  .strict();

/** A same-ID, same-release import whose digest differed; retained, never applied. */
const packageConflictSchema = z
  .object({
    documentDigest: z.string().regex(/^sha256:[a-f0-9]{64}$/),
    recordedAt: z.string().datetime({ offset: true }),
    release: z.number().int().positive(),
  })
  .strict();

/**
 * ADR 0017 Imported Package projection. Origin is immutable and separate from
 * Official releases: no receipt, no supersedes chain, and the same dimensioned
 * assessment as Collections so Apply can reuse the guarded Collection path.
 */
export const publicImportedPackageSchema = z
  .object({
    assessments: z.array(collectionAssessmentSchema).length(2),
    blockers: z.array(z.string().min(1).max(512)).max(8),
    compatibility: packageCompatibilitySchema,
    conflicts: z.array(packageConflictSchema).max(64),
    delta: packageDeltaSchema.nullable(),
    description: z.string().max(2_048),
    documentDigest: z.string().regex(/^sha256:[a-f0-9]{64}$/),
    executable: z.boolean(),
    importedAt: z.string().datetime({ offset: true }),
    origin: z.literal("imported"),
    packageId: z.string().min(1).max(128),
    release: z.number().int().positive(),
    skills: z.array(z.string().min(1).max(256)).min(1).max(128),
    source: z
      .object({
        repository: z.string().min(3).max(256),
        revision: z
          .string()
          .regex(/^[a-f0-9]{40}$/)
          .nullable(),
        sourceType: z.literal("github"),
      })
      .strict(),
    title: z.string().min(1).max(256),
  })
  .strict();

/** Outcome of the most recent `package.import`; every status is offline. */
export const publicPackageImportOutcomeSchema = z
  .object({
    documentDigest: z
      .string()
      .regex(/^sha256:[a-f0-9]{64}$/)
      .nullable(),
    fileName: z.string().min(1).max(256).nullable(),
    packageId: z.string().min(1).max(128).nullable(),
    recordedAt: z.string().datetime({ offset: true }),
    release: z.number().int().positive().nullable(),
    relatedRelease: z.number().int().positive().nullable(),
    status: z.enum([
      "cancelled",
      "conflict",
      "downgrade",
      "identical",
      "imported",
      "upgrade",
    ]),
  })
  .strict();

export const publicCollectionsStateSchema = z
  .object({
    acknowledgements: z.array(collectionAcknowledgementSchema).max(1_000),
    execution: publicCollectionExecutionSchema.nullable().optional(),
    lastImport: publicPackageImportOutcomeSchema.nullable().optional(),
    packages: z.array(publicImportedPackageSchema).max(1_000).optional(),
    plan: publicCollectionPlanSchema.nullable(),
    releases: z.array(publicCollectionReleaseSchema).max(1_000),
  })
  .strict();

export const publicTargetStateSchema = z
  .object({
    collections: publicCollectionsStateSchema.optional(),
    deletionBlocked: z.boolean(),
    inventory: publicInventoryStateSchema,
    mutation: publicMutationStateSchema,
    target: targetDefinitionSchema,
  })
  .strict();

/**
 * Main-owned Recovery Center projection. Repairs that already reached durable
 * storage but need a restart before the Target authority is rebuilt are listed
 * here so the renderer can explain the next step without inventing one.
 */
export const publicRecoveryStateSchema = z
  .object({
    repairedTargets: z
      .array(
        z
          .object({
            harnessId: z.string().min(1).max(128),
            id: targetIdSchema,
            label: z.string().min(1).max(256),
          })
          .strict(),
      )
      .max(1_000),
    restartRequired: z.boolean(),
  })
  .strict();

/**
 * ADR 0021: a skills.sh handoff record is main-derived publication data
 * (a reviewed GitHub `owner/repository` plus one skill slug) with an opaque
 * session-bound id. The renderer names a record; it never supplies a URL.
 */
export const publicSkillsShHandoffRecordSchema = z
  .object({
    id: z.string().regex(/^[a-f0-9]{64}$/),
    kind: z.literal("skills-sh"),
    owner: z.string().min(1).max(39),
    repository: z.string().min(1).max(100),
    skill: z.string().min(1).max(256).nullable(),
    sourceEntry: z
      .object({
        name: z.string().min(1).max(256),
        scope: z.enum(["global", "project"]),
      })
      .strict(),
  })
  .strict();

export type PublicSkillsShHandoffRecord = z.infer<
  typeof publicSkillsShHandoffRecordSchema
>;

/**
 * Git publication (ADR 0019 / ADR 0020). The renderer never sees a path: the
 * export source is a main-owned folder grant (opaque id plus label), export
 * writes through a main-owned destination dialog, and the only Git facts the
 * renderer may supply are the remote text and the branch name.
 */
export const publicPublicationSourceSchema = z
  .object({
    chosenAt: z.string().datetime({ offset: true }),
    exporterVersion: z.literal(1),
    fileCount: z.number().int().positive(),
    grantId: z.string().min(1).max(256),
    label: z.string().min(1).max(256),
    skills: z.array(z.string().min(1).max(64)).min(1).max(128),
    treeDigest: z.string().regex(/^sha256:[a-f0-9]{64}$/),
  })
  .strict();

export const publicPublicationExportSchema = z
  .object({
    destinationLabel: z.string().min(1).max(256),
    fileCount: z.number().int().positive(),
    treeDigest: z.string().regex(/^sha256:[a-f0-9]{64}$/),
    writtenAt: z.string().datetime({ offset: true }),
  })
  .strict();

export const publicationOutcomeStatusSchema = z.enum([
  "diverged",
  "not-published",
  "published",
  "uncertain",
]);

export const publicPublicationOutcomeSchema = z
  .object({
    branch: z.string().min(1).max(PUBLICATION_MAX_BRANCH_LENGTH),
    candidateCommit: z.string().regex(/^[a-f0-9]{40}$/),
    /** Remote ref after readback; `null` when absent, omitted when unreadable. */
    observedCommit: z
      .string()
      .regex(/^[a-f0-9]{40}$/)
      .nullable()
      .optional(),
    planId: z.string().min(1).max(256),
    recordedAt: z.string().datetime({ offset: true }),
    remote: publicationRemoteSchema,
    status: publicationOutcomeStatusSchema,
  })
  .strict();

export const publicPublicationGuardSchema = z
  .object({
    committedAt: z.string().datetime({ offset: true }),
    lastReadback: publicationOutcomeStatusSchema.nullable(),
    lastReadbackAt: z.string().datetime({ offset: true }).nullable(),
    phase: z.enum(["pushing", "uncertain"]),
    plan: publicationPlanV1Schema,
  })
  .strict();

export const publicPublicationStateSchema = z
  .object({
    activeOperationId: z.string().min(1).max(256).nullable(),
    available: z.boolean(),
    export: publicPublicationExportSchema.nullable(),
    guard: publicPublicationGuardSchema.nullable(),
    lastError: rendererErrorSchema.nullable(),
    lastOutcome: publicPublicationOutcomeSchema.nullable(),
    phase: z.enum([
      "choosing",
      "exporting",
      "idle",
      "planned",
      "preparing",
      "pushing",
      "reconciling",
    ]),
    plan: publicationPlanV1Schema.nullable(),
    source: publicPublicationSourceSchema.nullable(),
  })
  .strict();

export const choosePublicationSourceRequestSchema = z
  .object({
    type: z.literal("publication.choose-source"),
    version: z.literal(WORKSPACE_PROTOCOL_VERSION),
  })
  .strict();

export const exportPublicationRequestSchema = z
  .object({
    type: z.literal("publication.export"),
    version: z.literal(WORKSPACE_PROTOCOL_VERSION),
  })
  .strict();

export const preparePublicationRequestSchema = z
  .object({
    branch: z.string().min(1).max(PUBLICATION_MAX_BRANCH_LENGTH),
    remote: z.string().min(1).max(PUBLICATION_MAX_REMOTE_LENGTH),
    type: z.literal("publication.prepare"),
    version: z.literal(WORKSPACE_PROTOCOL_VERSION),
  })
  .strict();

export const requestPublicationReviewSchema = z
  .object({
    planId: z.string().min(1).max(256),
    type: z.literal("publication.review.request"),
    version: z.literal(WORKSPACE_PROTOCOL_VERSION),
  })
  .strict();

export const discardPublicationRequestSchema = z
  .object({
    planId: z.string().min(1).max(256),
    type: z.literal("publication.discard"),
    version: z.literal(WORKSPACE_PROTOCOL_VERSION),
  })
  .strict();

export const reconcilePublicationRequestSchema = z
  .object({
    type: z.literal("publication.reconcile"),
    version: z.literal(WORKSPACE_PROTOCOL_VERSION),
  })
  .strict();

/**
 * Studio authoring (ADR 0018). The renderer holds opaque grant ids and Draft
 * ids only: main owns the native directory dialogs, the canonical roots, the
 * static validator, the structured preview, the Draft store, and the atomic
 * export. Findings carry root-relative locations, never raw content.
 */
export const MAX_STUDIO_GRANTS = 8;

export const publicStudioGrantSchema = z
  .object({
    grantedAt: z.string().datetime({ offset: true }),
    id: z.string().min(1).max(256),
    label: z.string().min(1).max(256),
    purpose: z.literal("author"),
    validation: studioValidationSchema,
  })
  .strict();

export const publicStudioDraftSchema = z
  .object({
    createdAt: z.string().datetime({ offset: true }),
    id: z.string().min(1).max(64),
    name: z.string().max(WELL_KNOWN_LIMITS.maxSkillNameLength),
    revision: z.number().int().positive(),
    skillMd: z.string().max(STUDIO_MAX_DRAFT_TEXT_LENGTH),
    updatedAt: z.string().datetime({ offset: true }),
    validation: studioValidationSchema,
  })
  .strict();

export const publicStudioPreviewSchema = z
  .object({
    draftId: z.string().min(1).max(64),
    preview: studioPreviewSchema,
    renderedAt: z.string().datetime({ offset: true }),
    revision: z.number().int().positive(),
  })
  .strict();

export const publicStudioExportSchema = z
  .object({
    destinationLabel: z.string().min(1).max(256),
    draftId: z.string().min(1).max(64),
    fileCount: z.number().int().positive(),
    name: z.string().min(1).max(WELL_KNOWN_LIMITS.maxSkillNameLength),
    writtenAt: z.string().datetime({ offset: true }),
  })
  .strict();

export const publicStudioStateSchema = z
  .object({
    activeOperationId: z.string().min(1).max(256).nullable(),
    available: z.boolean(),
    /** Draft ids quarantined at restore; content is never surfaced. */
    draftFailures: z
      .array(
        z
          .object({
            draftId: z.string().min(1).max(64),
            reason: z.enum(["corrupt", "newer-schema", "unreadable"]),
          })
          .strict(),
      )
      .max(256),
    drafts: z.array(publicStudioDraftSchema).max(32),
    grants: z.array(publicStudioGrantSchema).max(MAX_STUDIO_GRANTS),
    lastError: rendererErrorSchema.nullable(),
    lastExport: publicStudioExportSchema.nullable(),
    preview: publicStudioPreviewSchema.nullable(),
  })
  .strict();

export const openStudioFolderRequestSchema = z
  .object({
    type: z.literal("studio.open"),
    version: z.literal(WORKSPACE_PROTOCOL_VERSION),
  })
  .strict();

export const releaseStudioGrantRequestSchema = z
  .object({
    grantId: z.string().min(1).max(256),
    type: z.literal("studio.release"),
    version: z.literal(WORKSPACE_PROTOCOL_VERSION),
  })
  .strict();

export const validateStudioGrantRequestSchema = z
  .object({
    grantId: z.string().min(1).max(256),
    type: z.literal("studio.validate"),
    version: z.literal(WORKSPACE_PROTOCOL_VERSION),
  })
  .strict();

export const createStudioDraftRequestSchema = z
  .object({
    /** When present, seeds the Draft from the granted folder's SKILL.md. */
    grantId: z.string().min(1).max(256).optional(),
    type: z.literal("studio.draft.create"),
    version: z.literal(WORKSPACE_PROTOCOL_VERSION),
  })
  .strict();

export const saveStudioDraftRequestSchema = z
  .object({
    draftId: z.string().min(1).max(64),
    expectedRevision: z.number().int().positive(),
    skillMd: z.string().max(STUDIO_MAX_DRAFT_TEXT_LENGTH),
    type: z.literal("studio.draft.save"),
    version: z.literal(WORKSPACE_PROTOCOL_VERSION),
  })
  .strict();

export const deleteStudioDraftRequestSchema = z
  .object({
    draftId: z.string().min(1).max(64),
    expectedRevision: z.number().int().positive(),
    type: z.literal("studio.draft.delete"),
    version: z.literal(WORKSPACE_PROTOCOL_VERSION),
  })
  .strict();

export const previewStudioDraftRequestSchema = z
  .object({
    draftId: z.string().min(1).max(64),
    type: z.literal("studio.preview"),
    version: z.literal(WORKSPACE_PROTOCOL_VERSION),
  })
  .strict();

export const exportStudioDraftRequestSchema = z
  .object({
    draftId: z.string().min(1).max(64),
    type: z.literal("studio.export"),
    version: z.literal(WORKSPACE_PROTOCOL_VERSION),
  })
  .strict();

export const workspaceSnapshotSchema = z
  .object({
    blockedTargets: z
      .array(blockedTargetDefinitionSchema)
      .max(1_000)
      .optional(),
    preferences: publicPreferencesSchema.optional(),
    publication: publicPublicationStateSchema.optional(),
    studio: publicStudioStateSchema.optional(),
    recovery: publicRecoveryStateSchema.optional(),
    skillsShHandoffs: z
      .array(publicSkillsShHandoffRecordSchema)
      .max(10_000)
      .optional(),
    eventSequence: z.number().int().nonnegative(),
    comparison: publicComparisonSchema.nullable().optional(),
    collections: publicCollectionsStateSchema.optional(),
    inventory: publicInventoryStateSchema,
    mutation: publicMutationStateSchema,
    schemaVersion: z.literal(WORKSPACE_PROTOCOL_VERSION),
    sessionEpoch: z.string().min(1).max(256),
    sourceInspection: publicSourceInspectionStateSchema.optional(),
    stateRevision: z.number().int().nonnegative(),
    target: targetDefinitionSchema,
    targets: z.array(publicTargetStateSchema).max(1_000).optional(),
  })
  .strict();

const snapshotChangedEventSchema = z
  .object({
    sequence: z.number().int().positive(),
    sessionEpoch: z.string().min(1).max(256),
    snapshot: workspaceSnapshotSchema,
    stateRevision: z.number().int().positive(),
    type: z.literal("snapshot.changed"),
  })
  .strict();

const resyncRequiredEventSchema = z
  .object({
    reason: z.literal("buffer_overflow"),
    sequence: z.number().int().positive(),
    sessionEpoch: z.string().min(1).max(256),
    stateRevision: z.number().int().positive(),
    type: z.literal("resync.required"),
  })
  .strict();

export const desktopEventSchema = z.discriminatedUnion("type", [
  snapshotChangedEventSchema,
  resyncRequiredEventSchema,
]);

export const workspaceSnapshotResultSchema = z.discriminatedUnion("ok", [
  z.object({ ok: z.literal(true), value: workspaceSnapshotSchema }).strict(),
  z.object({ error: rendererErrorSchema, ok: z.literal(false) }).strict(),
]);

export const refreshRequestSchema = z
  .object({
    targetId: targetIdSchema,
    type: z.literal("inventory.refresh"),
    version: z.literal(WORKSPACE_PROTOCOL_VERSION),
  })
  .strict();

export const cancelRequestSchema = z
  .object({
    operationId: z.string().min(1).max(256),
    type: z.literal("inventory.cancel"),
    version: z.literal(WORKSPACE_PROTOCOL_VERSION),
  })
  .strict();

export const prepareMutationRequestSchema = z
  .object({
    intent: mutationIntentSchema,
    targetId: targetIdSchema,
    type: z.literal("mutation.prepare"),
    version: z.literal(WORKSPACE_PROTOCOL_VERSION),
  })
  .strict();

export function isGithubOwnerRepository(source: string): boolean {
  return mutationIntentSchema.safeParse({
    names: ["skill"],
    scope: "project",
    source: { source, sourceType: "github" },
    type: "add",
  }).success;
}

/**
 * ADR 0015: the renderer sends only the exact source text. Main classifies
 * it into a Source Descriptor, rejects unsupported forms before any spawn,
 * and runs the read-only listing through the Target's Skills Process.
 */
export const inspectSourceRequestSchema = z
  .object({
    source: z.string().min(1).max(2_048),
    targetId: targetIdSchema,
    type: z.literal("source.inspect"),
    version: z.literal(WORKSPACE_PROTOCOL_VERSION),
  })
  .strict();

export const requestReviewSchema = z
  .object({
    preparedMutationId: z.string().min(1).max(256),
    type: z.literal("review.request"),
    version: z.literal(WORKSPACE_PROTOCOL_VERSION),
  })
  .strict();

export const requestHostTrustReviewSchema = z
  .object({
    targetId: targetIdSchema,
    type: z.literal("host-trust.review"),
    version: z.literal(WORKSPACE_PROTOCOL_VERSION),
  })
  .strict();

export const requestCancellationReviewSchema = z
  .object({
    operationId: z.string().min(1).max(256),
    type: z.literal("review.cancel-request"),
    version: z.literal(WORKSPACE_PROTOCOL_VERSION),
  })
  .strict();

export const reconcileMutationRequestSchema = z
  .object({
    targetId: targetIdSchema,
    type: z.literal("mutation.reconcile"),
    version: z.literal(WORKSPACE_PROTOCOL_VERSION),
  })
  .strict();

export const createTargetRequestSchema = z
  .object({
    definition: targetDraftSchema,
    type: z.literal("target.create"),
    version: z.literal(WORKSPACE_PROTOCOL_VERSION),
  })
  .strict();

export const updateTargetRequestSchema = z
  .object({
    definition: targetDraftSchema,
    targetId: targetIdSchema,
    type: z.literal("target.update"),
    version: z.literal(WORKSPACE_PROTOCOL_VERSION),
  })
  .strict();

export const deleteTargetRequestSchema = z
  .object({
    targetId: targetIdSchema,
    type: z.literal("target.delete"),
    version: z.literal(WORKSPACE_PROTOCOL_VERSION),
  })
  .strict();

/**
 * Typed repair for a Target whose legacy singular harness could not be
 * mapped during the v3 -> v4 migration. The renderer only names the blocked
 * Target and the registry harness that replaces the unknown legacy value.
 */
export const repairTargetRequestSchema = z
  .object({
    harnessId: z.string().min(1).max(128),
    targetId: targetIdSchema,
    type: z.literal("target.repair"),
    version: z.literal(WORKSPACE_PROTOCOL_VERSION),
  })
  .strict();

/**
 * The only browser-opening capability: name an existing session handoff
 * record. Main rebuilds and allowlists the URL before the system browser
 * sees it, and reports only that a page was opened.
 */
export const skillsShHandoffRequestSchema = z
  .object({
    recordId: z.string().regex(/^[a-f0-9]{64}$/),
    type: z.literal("handoff.skills-sh"),
    version: z.literal(WORKSPACE_PROTOCOL_VERSION),
  })
  .strict();

/**
 * ADR 0023: locale and appearance are main-owned durable preferences. The
 * renderer sends a typed partial update; main persists, resolves the
 * effective locale, and republishes the projection to every endpoint.
 */
export const updatePreferencesRequestSchema = z
  .object({
    patch: preferencesPatchSchema,
    type: z.literal("preferences.update"),
    version: z.literal(WORKSPACE_PROTOCOL_VERSION),
  })
  .strict();

export const openComparisonRequestSchema = z
  .object({
    leftTargetId: targetIdSchema,
    rightTargetId: targetIdSchema,
    type: z.literal("comparison.open"),
    version: z.literal(WORKSPACE_PROTOCOL_VERSION),
  })
  .strict()
  .refine((request) => request.leftTargetId !== request.rightTargetId);

export const prepareComparisonRequestSchema = z
  .object({
    comparisonId: z.string().min(1).max(256),
    destinationTargetId: targetIdSchema,
    rowKey: z.string().min(1).max(256),
    type: z.literal("comparison.prepare"),
    version: z.literal(WORKSPACE_PROTOCOL_VERSION),
  })
  .strict();

/**
 * Offline `.skillpack` import (ADR 0017). The renderer never names a path:
 * main opens the native file dialog, reads the bytes, and records the outcome
 * in `collections.lastImport`.
 */
export const importPackageRequestSchema = z
  .object({
    type: z.literal("package.import"),
    version: z.literal(WORKSPACE_PROTOCOL_VERSION),
  })
  .strict();

/**
 * `origin` selects the recipe authority: `official` (default, the bundled
 * catalog) or `imported` (a Package store record). For imported recipes
 * `collectionId` is the package ID and `manifestDigest` the document digest.
 */
export const prepareCollectionRequestSchema = z
  .object({
    collectionId: z.string().min(1).max(128),
    manifestDigest: z.string().regex(/^sha256:[a-f0-9]{64}$/),
    origin: packageOriginSchema.optional(),
    releaseNumber: z.number().int().positive(),
    scope: z.enum(["global", "project"]),
    selections: z
      .array(
        z
          .object({
            mode: z.enum(["add", "reapply"]),
            name: z.string().min(1).max(256),
          })
          .strict(),
      )
      .min(1)
      .max(128)
      .refine(
        (selections) =>
          new Set(selections.map(({ name }) => name)).size ===
          selections.length,
      ),
    targetId: targetIdSchema,
    type: z.literal("collection.prepare"),
    version: z.literal(WORKSPACE_PROTOCOL_VERSION),
  })
  .strict();

export const prepareCollectionAcrossTargetsRequestSchema = z
  .object({
    collectionId: z.string().min(1).max(128),
    manifestDigest: z.string().regex(/^sha256:[a-f0-9]{64}$/),
    origin: packageOriginSchema.optional(),
    releaseNumber: z.number().int().positive(),
    targets: z
      .array(
        z
          .object({
            scope: z.enum(["global", "project"]),
            selections: z
              .array(collectionSelectionSchema)
              .min(1)
              .max(128)
              .refine(
                (selections) =>
                  new Set(selections.map(({ name }) => name)).size ===
                  selections.length,
              ),
            targetId: targetIdSchema,
          })
          .strict(),
      )
      .min(1)
      .max(128)
      .refine(
        (targets) =>
          new Set(targets.map(({ targetId }) => targetId)).size ===
          targets.length,
      ),
    type: z.literal("collection.prepare-many"),
    version: z.literal(WORKSPACE_PROTOCOL_VERSION),
  })
  .strict();

export const requestCollectionReviewSchema = z
  .object({
    collectionPlanId: z.string().min(1).max(256),
    type: z.literal("collection.review.request"),
    version: z.literal(WORKSPACE_PROTOCOL_VERSION),
  })
  .strict();

export const workspaceRequestSchema = z.discriminatedUnion("type", [
  refreshRequestSchema,
  cancelRequestSchema,
  prepareMutationRequestSchema,
  inspectSourceRequestSchema,
  requestReviewSchema,
  requestHostTrustReviewSchema,
  requestCancellationReviewSchema,
  reconcileMutationRequestSchema,
  createTargetRequestSchema,
  updateTargetRequestSchema,
  deleteTargetRequestSchema,
  repairTargetRequestSchema,
  skillsShHandoffRequestSchema,
  updatePreferencesRequestSchema,
  openComparisonRequestSchema,
  prepareComparisonRequestSchema,
  prepareCollectionRequestSchema,
  prepareCollectionAcrossTargetsRequestSchema,
  requestCollectionReviewSchema,
  importPackageRequestSchema,
  choosePublicationSourceRequestSchema,
  exportPublicationRequestSchema,
  preparePublicationRequestSchema,
  requestPublicationReviewSchema,
  discardPublicationRequestSchema,
  reconcilePublicationRequestSchema,
  openStudioFolderRequestSchema,
  releaseStudioGrantRequestSchema,
  validateStudioGrantRequestSchema,
  createStudioDraftRequestSchema,
  saveStudioDraftRequestSchema,
  deleteStudioDraftRequestSchema,
  previewStudioDraftRequestSchema,
  exportStudioDraftRequestSchema,
]);

export const workspaceRequestResultSchema = z.discriminatedUnion("ok", [
  z
    .object({
      ok: z.literal(true),
      value: z.object({ operationId: z.string().min(1).max(256) }).strict(),
    })
    .strict(),
  z.object({ error: rendererErrorSchema, ok: z.literal(false) }).strict(),
]);

export type CommandPlan = z.infer<typeof commandPlanSchema>;
export type DesktopEvent = z.infer<typeof desktopEventSchema>;
export type MutationIntent = z.infer<typeof mutationIntentSchema>;
export type PublicInventoryEntry = z.infer<typeof publicInventoryEntrySchema>;
export type PublicInventoryState = z.infer<typeof publicInventoryStateSchema>;
export type PublicComparison = z.infer<typeof publicComparisonSchema>;
export type PublicCollectionsState = z.infer<
  typeof publicCollectionsStateSchema
>;
export type PublicCollectionPlan = z.infer<typeof publicCollectionPlanSchema>;
export type PublicSingleTargetCollectionPlan = z.infer<
  typeof publicSingleTargetCollectionPlanSchema
>;
export type PublicMultiTargetCollectionPlan = z.infer<
  typeof publicMultiTargetCollectionPlanSchema
>;
export type PublicCollectionExecution = z.infer<
  typeof publicCollectionExecutionSchema
>;
export type PublicImportedPackage = z.infer<typeof publicImportedPackageSchema>;
export type PublicPackageImportOutcome = z.infer<
  typeof publicPackageImportOutcomeSchema
>;
export type PackageOrigin = z.infer<typeof packageOriginSchema>;
export type PublicPublicationState = z.infer<
  typeof publicPublicationStateSchema
>;
export type PublicPublicationSource = z.infer<
  typeof publicPublicationSourceSchema
>;
export type PublicPublicationOutcome = z.infer<
  typeof publicPublicationOutcomeSchema
>;
export type PublicPublicationGuard = z.infer<
  typeof publicPublicationGuardSchema
>;
export type PublicStudioState = z.infer<typeof publicStudioStateSchema>;
export type PublicStudioValidation = z.infer<typeof studioValidationSchema>;
export type PublicStudioFinding = PublicStudioValidation["findings"][number];
export type PublicStudioPreviewBlock = z.infer<
  typeof studioPreviewSchema
>["blocks"][number];
export type PublicStudioPreviewInline = Extract<
  PublicStudioPreviewBlock,
  { kind: "paragraph" }
>["children"][number];
export type PublicStudioGrant = z.infer<typeof publicStudioGrantSchema>;
export type PublicStudioDraft = z.infer<typeof publicStudioDraftSchema>;
export type PublicStudioPreview = z.infer<typeof publicStudioPreviewSchema>;
export type PublicStudioExport = z.infer<typeof publicStudioExportSchema>;
export type PrepareCollectionRequest = z.infer<
  typeof prepareCollectionRequestSchema
>;
export type PrepareCollectionAcrossTargetsRequest = z.infer<
  typeof prepareCollectionAcrossTargetsRequestSchema
>;
export type PublicMutationState = z.infer<typeof publicMutationStateSchema>;
export type RendererError = z.infer<typeof rendererErrorSchema>;
export type DurableTargetDefinition = z.infer<
  typeof durableTargetDefinitionSchema
>;
export type TargetDefinition = z.infer<typeof targetDefinitionSchema>;
export type BlockedTargetDefinition = z.infer<
  typeof blockedTargetDefinitionSchema
>;
export type PublicRecoveryState = z.infer<typeof publicRecoveryStateSchema>;
export type TargetDraft = z.infer<typeof targetDraftSchema>;
export type WorkspaceRequest = z.infer<typeof workspaceRequestSchema>;
export type WorkspaceRequestResult = z.infer<
  typeof workspaceRequestResultSchema
>;
export type WorkspaceSnapshot = z.infer<typeof workspaceSnapshotSchema>;
export type WorkspaceSnapshotResult = z.infer<
  typeof workspaceSnapshotResultSchema
>;

export interface WorkspaceBridge {
  cancelInventory(operationId: string): Promise<WorkspaceRequestResult>;
  compareTargets(
    leftTargetId: string,
    rightTargetId: string,
  ): Promise<WorkspaceRequestResult>;
  createTarget(definition: TargetDraft): Promise<WorkspaceRequestResult>;
  deleteTarget(targetId: string): Promise<WorkspaceRequestResult>;
  prepareComparison(
    comparisonId: string,
    rowKey: string,
    destinationTargetId: string,
  ): Promise<WorkspaceRequestResult>;
  prepareCollection(
    request: Omit<PrepareCollectionRequest, "type" | "version">,
  ): Promise<WorkspaceRequestResult>;
  prepareCollectionAcrossTargets(
    request: Omit<PrepareCollectionAcrossTargetsRequest, "type" | "version">,
  ): Promise<WorkspaceRequestResult>;
  getSnapshot(): Promise<WorkspaceSnapshotResult>;
  handoffSkillsSh(recordId: string): Promise<WorkspaceRequestResult>;
  importPackage(): Promise<WorkspaceRequestResult>;
  choosePublicationSource(): Promise<WorkspaceRequestResult>;
  exportPublication(): Promise<WorkspaceRequestResult>;
  preparePublication(
    remote: string,
    branch: string,
  ): Promise<WorkspaceRequestResult>;
  requestPublicationReview(planId: string): Promise<WorkspaceRequestResult>;
  discardPublication(planId: string): Promise<WorkspaceRequestResult>;
  reconcilePublication(): Promise<WorkspaceRequestResult>;
  openStudioFolder(): Promise<WorkspaceRequestResult>;
  releaseStudioGrant(grantId: string): Promise<WorkspaceRequestResult>;
  validateStudioGrant(grantId: string): Promise<WorkspaceRequestResult>;
  createStudioDraft(grantId?: string): Promise<WorkspaceRequestResult>;
  saveStudioDraft(
    draftId: string,
    expectedRevision: number,
    skillMd: string,
  ): Promise<WorkspaceRequestResult>;
  deleteStudioDraft(
    draftId: string,
    expectedRevision: number,
  ): Promise<WorkspaceRequestResult>;
  previewStudioDraft(draftId: string): Promise<WorkspaceRequestResult>;
  exportStudioDraft(draftId: string): Promise<WorkspaceRequestResult>;
  inspectSource(
    targetId: string,
    source: string,
  ): Promise<WorkspaceRequestResult>;
  prepareMutation(
    targetId: string,
    intent: MutationIntent,
  ): Promise<WorkspaceRequestResult>;
  reconcileMutation(targetId: string): Promise<WorkspaceRequestResult>;
  repairTarget(
    targetId: string,
    harnessId: string,
  ): Promise<WorkspaceRequestResult>;
  refreshInventory(targetId: string): Promise<WorkspaceRequestResult>;
  requestHostTrustReview(targetId: string): Promise<WorkspaceRequestResult>;
  requestCollectionReview(
    collectionPlanId: string,
  ): Promise<WorkspaceRequestResult>;
  requestCancellationReview(
    operationId: string,
  ): Promise<WorkspaceRequestResult>;
  requestReview(preparedMutationId: string): Promise<WorkspaceRequestResult>;
  subscribe(listener: (event: DesktopEvent) => void): () => void;
  updatePreferences(patch: PreferencesPatch): Promise<WorkspaceRequestResult>;
  updateTarget(
    targetId: string,
    definition: TargetDraft,
  ): Promise<WorkspaceRequestResult>;
}
