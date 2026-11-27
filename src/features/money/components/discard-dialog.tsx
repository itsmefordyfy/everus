import { ConfirmationDialog } from '@/components/ui/confirmation-dialog';

export type DiscardDialogProps = {
  visible: boolean;
  title: string;
  message: string;
  discardLabel: string;
  keepLabel: string;
  onKeep: () => void;
  onDiscard: () => void;
};

/** "Discard your changes?" for a form with unsaved edits. */
export function DiscardDialog({ visible, title, message, discardLabel, keepLabel, onKeep, onDiscard }: DiscardDialogProps) {
  return <ConfirmationDialog visible={visible} title={title} message={message} confirmLabel={discardLabel} cancelLabel={keepLabel} destructive onCancel={onKeep} onConfirm={onDiscard} />;
}
