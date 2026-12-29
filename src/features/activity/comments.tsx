"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { TextAreaField } from "@/components/form-field";
import { ProblemAlert } from "@/components/problem-alert";
import { Button } from "@/components/ui/button";
import type { Schema } from "@/lib/api-types";
import { browserApi, dataOf, inOrganization, onceInOrganization, pageOf } from "@/lib/browser-api";
import { formatTime } from "@/lib/dates";
import type { DocumentKind } from "@/lib/documents";
import { requiredText } from "@/lib/form-values";
import { useSave } from "@/lib/use-save";
import { ActivityList } from "./activity-list";

type Place = Readonly<{ organizationId: string; kind: DocumentKind; id: string }>;

const commentInput = z.object({ body: requiredText(2000) });

function CommentForm({ organizationId, kind, id }: Place) {
  const form = useForm({ resolver: zodResolver(commentInput), defaultValues: { body: "" } });
  const change = useSave(
    (body: z.infer<typeof commentInput>, key) => {
      const params = { ...onceInOrganization(organizationId, key), path: { id } };
      return dataOf(browserApi().POST(`/${kind}/{id}/comments`, { params, body }));
    },
    () => form.reset(),
  );
  return (
    <form noValidate className="grid gap-3" onSubmit={form.handleSubmit((values) => change.mutate(values))}>
      <ProblemAlert error={change.error} />
      <TextAreaField
        id="comment"
        label="Your comment"
        help="Everyone who can open this page can read it. It cannot be changed or deleted."
        error={form.formState.errors.body?.message}
        {...form.register("body")}
      />
      <Button type="submit" variant="outline" className="justify-self-start" disabled={change.isPending}>
        {change.isPending ? "Saving…" : "Add comment"}
      </Button>
    </form>
  );
}

type Props = Place & Readonly<{ items: readonly Schema<"Comment">[]; nextCursor: string | null }>;

/** What people wrote about a document, newest first. */
export function Comments({ items, nextCursor, ...place }: Props) {
  const { organizationId, kind, id } = place;
  const load = async (cursor: string) => {
    const params = { ...inOrganization(organizationId), path: { id }, query: { cursor } };
    return pageOf(browserApi().GET(`/${kind}/{id}/comments`, { params }));
  };
  return (
    <div className="grid gap-4">
      <CommentForm {...place} />
      <ActivityList
        label="Comments"
        olderLabel="Show older comments"
        emptyText="There are no comments yet."
        items={items}
        nextCursor={nextCursor}
        load={load}
      >
        {(comment) => (
          <>
            <p className="break-words whitespace-pre-line">{comment.body}</p>
            <p className="text-sm text-muted-foreground">
              {comment.author.display_name}, {formatTime(comment.created_at)}
            </p>
          </>
        )}
      </ActivityList>
    </div>
  );
}
