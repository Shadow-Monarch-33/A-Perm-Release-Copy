import { ChoiceOption, ChoiceSelect } from "../../components/ui/ChoiceSelect";
import { PUZZLES, isEventId, type EventId } from "../../core/events";

export function ProfilePuzzlePicker({ eventId, onChange }: { eventId: EventId; onChange: (event: EventId) => void }) {
  return (
    <label className="analytics-select-wrap">
      <span>Puzzle</span>
      <ChoiceSelect aria-label="Profile puzzle" value={eventId} onValueChange={(value) => {
        if (isEventId(value)) onChange(value);
      }}>
        {PUZZLES.map((event) => <ChoiceOption key={event.id} value={event.id}>{event.name}</ChoiceOption>)}
      </ChoiceSelect>
    </label>
  );
}
