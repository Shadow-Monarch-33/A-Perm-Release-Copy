import { CarFront, Clock3, Flag, Heart, Lightbulb, PawPrint, Pizza, Smile, Trophy, X } from "lucide-react";
import * as Picker from "emoji-picker-react/primitives";

const categoryIcons = {
  [Picker.Categories.SUGGESTED]: <Clock3 size={15} aria-hidden="true" />,
  [Picker.Categories.SMILEYS_PEOPLE]: <Smile size={15} aria-hidden="true" />,
  [Picker.Categories.ANIMALS_NATURE]: <PawPrint size={15} aria-hidden="true" />,
  [Picker.Categories.FOOD_DRINK]: <Pizza size={15} aria-hidden="true" />,
  [Picker.Categories.TRAVEL_PLACES]: <CarFront size={15} aria-hidden="true" />,
  [Picker.Categories.ACTIVITIES]: <Trophy size={15} aria-hidden="true" />,
  [Picker.Categories.OBJECTS]: <Lightbulb size={15} aria-hidden="true" />,
  [Picker.Categories.SYMBOLS]: <Heart size={15} aria-hidden="true" />,
  [Picker.Categories.FLAGS]: <Flag size={15} aria-hidden="true" />,
};

export default function ProfileEmojiPicker({ onSelect, onClose }: {
  onSelect: (emoji: string) => void;
  onClose: () => void;
}) {
  return (
    <Picker.Root
      appearance="default"
      className="v3-mac-emoji"
      colorScheme={document.documentElement.dataset.theme === "dark" ? "dark" : "light"}
      emojiStyle="native"
      suggestedEmojisMode="recent"
      categoryIcons={categoryIcons}
      columns={7}
      autoFocusSearch
      keepSearchFocus
      searchPlaceholder="Search emoji"
      searchLabel="Search emoji"
      onEmojiClick={(choice) => onSelect(choice.emoji)}
    >
      <div className="v3-mac-emoji-top">
        <Picker.Search />
        <button className="v3-mac-emoji-close" type="button" aria-label="Close emoji picker" title="Close emoji picker" onClick={onClose}>
          <X size={15} aria-hidden="true" />
        </button>
      </div>
      <Picker.Viewport className="v3-mac-emoji-viewport">
        <Picker.List />
        <Picker.Empty />
        <Picker.Loading />
        <Picker.LoadError />
      </Picker.Viewport>
      <Picker.CategoryNav className="v3-mac-emoji-categories" />
    </Picker.Root>
  );
}
