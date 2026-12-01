import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch, type UseFormRegister } from "react-hook-form";
import { z } from "zod";
import {
  useContacts,
  useCreateDeal,
  useOrganizations,
  useUpdateDeal,
} from "../api/hooks";
import type { Contact, Deal, DealInput } from "../api/types";
import { STAGES, USUAL_PROBABILITY, isOpen, type Stage } from "../lib/stages";
import {
  Field,
  FormButtons,
  applyServerErrors,
  formStyles,
  invalid,
  useFocusWhenOpened,
} from "./Form";
import { useToast } from "./Toast";

const wholeNumber = /^\d+$/;

export const dealSchema = z.object({
  name: z.string().trim().min(1, "Enter a name"),
  organization_id: z.string().min(1, "Choose an organization"),
  main_contact_id: z.string(),
  stage: z.enum(STAGES, { message: "Choose a stage" }),
  value: z
    .string()
    .trim()
    .min(1, "Enter a value")
    .regex(wholeNumber, "Enter a whole number of dollars, 0 or more"),
  probability: z
    .string()
    .trim()
    .refine(
      (v) => wholeNumber.test(v) && Number(v) <= 100,
      "Enter a probability from 0 to 100",
    ),
  close_date: z.string(),
});
type Values = z.infer<typeof dealSchema>;
const FIELDS = [
  "name",
  "organization_id",
  "main_contact_id",
  "stage",
  "value",
  "probability",
  "close_date",
] as const;

type DealFormProps = {
  deal?: Deal;
  organizationId?: number;
  /** The stage a new deal starts in. */
  stage?: Stage;
  onDone: (saved: Deal) => void;
  onCancel: () => void;
};
type DirtyFields = Partial<Record<keyof Values, boolean>>;

function savedValues(deal: Deal): Values {
  return {
    name: deal.name,
    organization_id: String(deal.organization_id),
    main_contact_id: String(deal.main_contact_id ?? ""),
    stage: deal.stage,
    value: String(deal.value),
    probability: String(deal.probability),
    close_date: deal.close_date ?? "",
  };
}

function newDealValues(
  organizationId: number | undefined,
  stage: Stage,
): Values {
  return {
    name: "",
    organization_id: String(organizationId ?? ""),
    main_contact_id: "",
    stage,
    value: "",
    probability: String(USUAL_PROBABILITY[stage]),
    close_date: "",
  };
}

function defaultValues({
  deal,
  organizationId,
  stage = "New",
}: Pick<DealFormProps, "deal" | "organizationId" | "stage">): Values {
  return deal ? savedValues(deal) : newDealValues(organizationId, stage);
}

/** A deal keeps its own probability in its own stage; elsewhere it takes the stage's usual one. */
function probabilityFor(stage: Stage, deal: Deal | undefined): number {
  return deal && stage === deal.stage
    ? deal.probability
    : USUAL_PROBABILITY[stage];
}

function contactsAt(contacts: Contact[], organization: string): Contact[] {
  if (organization === "") return [];
  return contacts.filter((c) => String(c.organization_id) === organization);
}

/** The organization's contacts, once one is chosen. */
function MainContactField({
  register,
  organization,
  error,
}: {
  register: UseFormRegister<Values>;
  organization: string;
  error?: string;
}) {
  const { data: contacts = [] } = useContacts();
  return (
    <Field
      id="deal-contact"
      label="Main contact"
      error={error}
      hint={organization ? undefined : "Choose the organization first."}
    >
      <select
        id="deal-contact"
        className="input"
        disabled={!organization}
        {...register("main_contact_id")}
      >
        <option value="">No main contact</option>
        {contactsAt(contacts, organization).map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>
    </Field>
  );
}

function toDealInput(values: Values): DealInput {
  return {
    name: values.name.trim(),
    organization_id: Number(values.organization_id),
    main_contact_id: values.main_contact_id
      ? Number(values.main_contact_id)
      : null,
    stage: values.stage,
    value: Number(values.value),
    probability: Number(values.probability),
    close_date: values.close_date || null,
  };
}

/**
 * A new deal sends every field; an edit sends only the changed ones. Either way the
 * probability goes only when typed, so the backend gives a new stage its usual one.
 */
function fieldsToSend(
  input: DealInput,
  dirty: DirtyFields,
  editing: boolean,
): Partial<DealInput> {
  const isSent = (key: keyof DealInput) => {
    if (key === "probability" || editing) return Boolean(dirty[key]);
    return true;
  };
  return Object.fromEntries(
    FIELDS.filter(isSent).map((key) => [key, input[key]]),
  );
}

function useSaveDeal(deal: Deal | undefined) {
  const create = useCreateDeal();
  const update = useUpdateDeal(deal?.id ?? 0);
  return (body: Partial<DealInput>) =>
    deal ? update.mutateAsync(body) : create.mutateAsync(body);
}

function closeDateLabel(stage: Stage): string {
  return isOpen(stage) ? "Expected close date" : "Close date";
}

/**
 * Adding or editing a deal. When editing, only the fields that changed are sent. The
 * probability is sent only when the user changed it, so a new stage takes its usual
 * probability unless one was typed (decision 5).
 */
function DealFormInner({
  deal,
  organizationId,
  stage,
  onDone,
  onCancel,
}: DealFormProps) {
  const save = useSaveDeal(deal);
  const { data: organizations = [] } = useOrganizations();
  const { data: contacts = [] } = useContacts();
  const toast = useToast();

  const {
    register,
    handleSubmit,
    setError,
    setValue,
    getValues,
    setFocus,
    control,
    formState: { errors, isSubmitting, dirtyFields },
  } = useForm<Values>({
    resolver: zodResolver(dealSchema),
    defaultValues: defaultValues({ deal, organizationId, stage }),
  });
  const organizationValue = useWatch({ control, name: "organization_id" });
  const stageValue = useWatch({ control, name: "stage" });
  useFocusWhenOpened(setFocus, "name");

  // A main contact who doesn't work at the chosen organization is cleared (decision 6).
  const clearContactFromElsewhere = () => {
    const organization = getValues("organization_id");
    const current = getValues("main_contact_id");
    if (
      current &&
      !contactsAt(contacts, organization).some((c) => String(c.id) === current)
    )
      setValue("main_contact_id", "", { shouldDirty: true });
  };

  // Until the probability is typed, it follows the stage's usual probability.
  const followStageProbability = () => {
    if (dirtyFields.probability) return;
    const probability = probabilityFor(getValues("stage"), deal);
    setValue("probability", String(probability), { shouldDirty: false });
  };

  const onSubmit = async (values: Values) => {
    const body = fieldsToSend(toDealInput(values), dirtyFields, Boolean(deal));
    try {
      onDone(await save(body));
    } catch (error) {
      if (!applyServerErrors(error, setError, FIELDS))
        toast("Couldn't save the deal. Try again.");
    }
  };

  return (
    <form
      className={formStyles.form}
      onSubmit={handleSubmit(onSubmit)}
      noValidate
    >
      <Field id="deal-name" label="Name" required error={errors.name?.message}>
        <input
          id="deal-name"
          className="input"
          {...register("name")}
          {...invalid("deal-name", errors.name?.message)}
        />
      </Field>
      <Field
        id="deal-org"
        label="Organization"
        required
        error={errors.organization_id?.message}
      >
        <select
          id="deal-org"
          className="input"
          {...register("organization_id", {
            onChange: clearContactFromElsewhere,
          })}
          {...invalid("deal-org", errors.organization_id?.message)}
        >
          <option value="">Pick an organization</option>
          {organizations.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
        </select>
      </Field>
      <MainContactField
        register={register}
        organization={organizationValue}
        error={errors.main_contact_id?.message}
      />
      <div className={formStyles.row}>
        <Field
          id="deal-stage"
          label="Stage"
          required
          error={errors.stage?.message}
        >
          <select
            id="deal-stage"
            className="input"
            {...register("stage", {
              onChange: followStageProbability,
            })}
          >
            {STAGES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </Field>
        <Field
          id="deal-close"
          label={closeDateLabel(stageValue)}
          error={errors.close_date?.message}
        >
          <input
            id="deal-close"
            type="date"
            className="input"
            {...register("close_date")}
          />
        </Field>
      </div>
      <div className={formStyles.row}>
        <Field
          id="deal-value"
          label="Value (US$)"
          required
          error={errors.value?.message}
        >
          <input
            id="deal-value"
            className="input mono"
            inputMode="numeric"
            {...register("value")}
            {...invalid("deal-value", errors.value?.message)}
          />
        </Field>
        <Field
          id="deal-probability"
          label="Probability of close (%)"
          required
          error={errors.probability?.message}
        >
          <input
            id="deal-probability"
            className="input mono"
            inputMode="numeric"
            {...register("probability")}
            {...invalid("deal-probability", errors.probability?.message)}
          />
        </Field>
      </div>
      <FormButtons
        saving={isSubmitting}
        label={deal ? "Save changes" : "Add deal"}
        onCancel={onCancel}
      />
    </form>
  );
}

/** Waits for the lists the pickers need, so each select starts on its saved value. */
export function DealForm(props: DealFormProps) {
  const organizationsQuery = useOrganizations();
  const contactsQuery = useContacts();
  if (!organizationsQuery.data || !contactsQuery.data)
    return <p className="muted">Loading…</p>;
  return <DealFormInner {...props} />;
}
