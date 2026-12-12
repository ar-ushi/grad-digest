import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSeparator,
  FieldSet,
} from "@/components/ui/field";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  profileFields,
  educationFields,
  workFields,
  newEntry,
  profileDraft,
  profilePayload,
  profileRequest,
} from "@/lib/profile";

const titleCase = (value) =>
  value.replaceAll("_", " ").replace(/^./, (c) => c.toUpperCase());

// The only profile page component: name onboarding and the editable background form.
export default function Profile({ session }) {
  const [draft, setDraft] = useState(() => profileDraft());
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [retry, setRetry] = useState(0);
  const [step, setStep] = useState("name");
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [dirty, setDirty] = useState(false);
  const loadedUser = useRef(null);
  const token = session.access_token;

  useEffect(() => {
    // Token refreshes must not overwrite a form the user is editing.
    if (loadedUser.current === session.user.id) return;
    const controller = new AbortController();
    setLoading(true);
    setLoadError("");
    profileRequest(token, { signal: controller.signal }).then((data) => {
      if (controller.signal.aborted) return;
      setDraft(profileDraft(data || {}));
      setStep(data?.display_name ? "details" : "name");
      loadedUser.current = session.user.id;
      setLoading(false);
    });
    return () => controller.abort();
  }, [token, session.user.id, retry]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function change(name, value, section, key) {
    setDraft((current) => {
      const update = { [name]: value };
      if (name === "is_current" && value === "true") update.end_date = "";
      if (!section) return { ...current, ...update };
      return {
        ...current,
        [section]: current[section].map((row) =>
          row._key === key ? { ...row, ...update } : row,
        ),
      };
    });
    setDirty(true);
    setFeedback(null);
  }

  function addEntry(section, fields) {
    change(section, [...draft[section], newEntry(fields)]);
  }

  function removeEntry(section, key) {
    const row = draft[section].find((row) => row._key === key);
    if (
      row.id &&
      !window.confirm("Remove this saved entry when you save your profile?")
    )
      return;
    change(
      section,
      draft[section].filter((row) => row._key !== key),
    );
  }

  async function save(event) {
    event.preventDefault();
    if (!draft.display_name.trim()) {
      setFeedback({ type: "error", text: "Please enter your name." });
      return;
    }
    setSaving(true);
    setFeedback(null);
    try {
      const data = await profileRequest(token, {
        method: "PUT",
        body: profilePayload(draft),
      });
      setDraft(profileDraft(data));
      setDirty(false);
      setFeedback({
        type: "success",
        text: "Profile saved. You can come back and update it any time.",
      });
    } catch (error) {
      setFeedback({
        type: "error",
        text: error.message || "Could not save your profile.",
      });
    } finally {
      setSaving(false);
    }
  }

  // One renderer for onboarding, basics, education, and work fields.
  function renderFields(fields, values, prefix, onChange, autoFocus = false) {
    return fields.map(
      ({ name, label, type = "text", options, help, ...attributes }) => {
        const id = `${prefix}-${name}`;
        const disabled = name === "end_date" && values.is_current === "true";
        const props = {
          ...attributes,
          id,
          disabled,
          value: values[name] ?? "",
          autoFocus,
          "aria-describedby": help ? `${id}-help` : undefined,
          onChange: (event) => onChange(name, event.target.value),
        };
        if (name === "end_date") props.min = values.start_date || undefined;
        return (
          <Field
            key={name}
            className={type === "textarea" ? "sm:col-span-2" : undefined}
            data-disabled={disabled}
          >
            <FieldLabel htmlFor={id}>{label}</FieldLabel>
            {type === "select" ? (
              <NativeSelect {...props}>
                <NativeSelectOption value="">Not provided</NativeSelectOption>
                {options.map((option) => {
                  const [value, text] = Array.isArray(option)
                    ? option
                    : [option, titleCase(option)];
                  return (
                    <NativeSelectOption key={value} value={value}>
                      {text}
                    </NativeSelectOption>
                  );
                })}
              </NativeSelect>
            ) : type === "textarea" ? (
              <Textarea {...props} rows={2} />
            ) : (
              <Input {...props} type={type} />
            )}
            {help && (
              <FieldDescription id={`${id}-help`}>{help}</FieldDescription>
            )}
          </Field>
        );
      },
    );
  }

  const sections = [
    {
      name: "education",
      title: "Education",
      entryLabel: "Education",
      fields: educationFields,
      description:
        "Add each degree separately, including those still in progress. Keep grades in their original scale.",
      addLabel: "Add education",
    },
    {
      name: "work_experience",
      title: "Work experience",
      entryLabel: "Role",
      fields: workFields,
      description:
        "One entry per role. Add internships, contract work, or volunteering if relevant.",
      addLabel: "Add role",
    },
  ];

  return (
    <main className="mx-auto max-w-3xl space-y-8 p-6">
      <header className="flex items-center justify-between">
        <strong>Grad Digest</strong>
        <FieldDescription>Your profile</FieldDescription>
      </header>
      {loading ? (
        <FieldDescription role="status">Loading your profile…</FieldDescription>
      ) : loadError ? (
        <FieldGroup>
          <h1>Let’s get your profile ready</h1>
          <FieldError>{loadError}</FieldError>
          <Button
            variant="outline"
            onClick={() => setRetry((value) => value + 1)}
          >
            Try again
          </Button>
        </FieldGroup>
      ) : step === "name" ? (
        <form
          className="mx-auto max-w-md"
          onSubmit={(event) => {
            event.preventDefault();
            if (draft.display_name.trim()) setStep("details");
          }}
        >
          <FieldGroup>
            <FieldSet>
              <FieldLegend>What should we call you?</FieldLegend>
              <FieldDescription>
                Add a little background so application requirements can be put
                in context for you.
              </FieldDescription>
              <FieldGroup>
                {renderFields(
                  profileFields.filter(
                    (field) => field.name === "display_name",
                  ),
                  draft,
                  "welcome",
                  change,
                  true,
                )}
              </FieldGroup>
            </FieldSet>
            <FieldDescription>
              Signed in as {session.user.email}. Digests will use your verified
              account email.
            </FieldDescription>
            <Button type="submit" disabled={!draft.display_name.trim()}>
              Continue
            </Button>
            <FieldDescription>
              You’ll save everything together on the next page.
            </FieldDescription>
          </FieldGroup>
        </form>
      ) : (
        <form onSubmit={save}>
          <FieldSet disabled={saving}>
            <header>
              <h1 className="text-2xl font-semibold">A little about you</h1>
              <FieldDescription>
                Add what you know. Everything below your name is optional and
                can be updated later.
              </FieldDescription>
            </header>
            <FieldSet>
              <FieldLegend>The basics</FieldLegend>
              <FieldGroup className="grid sm:grid-cols-2">
                {renderFields(
                  profileFields,
                  { ...draft, account_email: session.user.email },
                  "profile",
                  change,
                )}
              </FieldGroup>
            </FieldSet>
            <FieldSeparator />
            <Accordion type="multiple">
              {sections.map((section) => (
                <AccordionItem key={section.name} value={section.name}>
                  <AccordionTrigger>
                    {section.title} ({draft[section.name].length} added ·
                    optional)
                  </AccordionTrigger>
                  <AccordionContent>
                    <FieldGroup>
                      <FieldDescription>{section.description}</FieldDescription>
                      {draft[section.name].map((row, index) => (
                        <FieldSet key={row._key}>
                          <FieldLegend variant="label">
                            {section.entryLabel} {index + 1}
                          </FieldLegend>
                          <FieldGroup className="grid sm:grid-cols-2">
                            {renderFields(
                              section.fields,
                              row,
                              row._key,
                              (name, value) =>
                                change(name, value, section.name, row._key),
                            )}
                          </FieldGroup>
                          <Field orientation="horizontal">
                            <Button
                              type="button"
                              variant="ghost"
                              onClick={() =>
                                removeEntry(section.name, row._key)
                              }
                            >
                              Remove {section.entryLabel.toLowerCase()}{" "}
                              {index + 1}
                            </Button>
                          </Field>
                        </FieldSet>
                      ))}
                      <Field orientation="horizontal">
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => addEntry(section.name, section.fields)}
                        >
                          {section.addLabel}
                        </Button>
                      </Field>
                    </FieldGroup>
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
            <Field orientation="horizontal">
              <FieldContent>
                <FieldDescription>
                  {dirty
                    ? "You have unsaved changes."
                    : "Your details are up to date."}
                </FieldDescription>
              </FieldContent>
              <Button type="submit">
                {saving ? "Saving…" : "Save profile"}
              </Button>
            </Field>
            {feedback &&
              (feedback.type === "error" ? (
                <FieldError>{feedback.text}</FieldError>
              ) : (
                <FieldDescription role="status">
                  {feedback.text}
                </FieldDescription>
              ))}
          </FieldSet>
        </form>
      )}
    </main>
  );
}
