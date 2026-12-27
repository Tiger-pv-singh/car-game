/**
 * Brand-new 6-Act cozy mystery story: "The Seven Notes of Elmwood House"
 * Longer, deeper progression with 10 distinct milestones spanning every room,
 * the 3D Closet, the Laptop, Radio, Bird Photography (including Night Owl),
 * Rainy Night ritual, and the Living Room tape finale.
 */
export const SPEAKERS = {
  narrator: { name: 'Narrator', icon: '✦', tone: '#e7d7bf' },
  you: { name: 'You', icon: '☁', tone: '#c7e0f4' },
  miso: { name: 'Miso', icon: '🐾', tone: '#f2b279' },
  note: { name: "Eli's Cassette Note", icon: '📼', tone: '#f4c7b8' },
  ledger: { name: 'Field Ledger', icon: '📖', tone: '#b9dec4' }
};

export const ROOM_LABELS = {
  bedroom: 'Bedroom',
  hallway: 'Hallway & Entry',
  living: 'Living Room',
  kitchen: 'Kitchen & Dining',
  bathroom: 'Bathroom',
  backyard: 'Backyard & Deck'
};

export class StoryEngine {
  constructor(storyBox) {
    this.box = storyBox;
    this.flags = new Set();
    this.visitedRooms = new Set(['bedroom']);
    this.birdsSeen = new Set();
    this.steps = {
      note1: false,      // Read Note #1 in Hallway
      petMiso: false,    // Pet Miso with 3D hand
      closet: false,     // Customize look/room in 3D Closet
      clean100: false,   // Tidy bedroom to 100%
      radio: false,      // Tune Lo-Fi Radio
      laptop: false,     // Boot ChillOS Laptop
      dayBird: false,    // Photograph any garden bird
      owlBird: false,    // Photograph the Night Owl on Rainy Night
      ledger: false,     // Read Eli's Ledger in Living Room
      kettle: false      // Start Copper Kettle in Kitchen
    };
    this.bonus = {
      mirror: false,
      rainyNight: false
    };
    this.onObjectiveChange = null;
  }

  getProgress() {
    const vals = Object.values(this.steps);
    const done = vals.filter(Boolean).length;
    return { done, total: vals.length };
  }

  getChecklist() {
    return [
      { id: 'note1', done: this.steps.note1, act: 'Act I', title: "Read Tape Note #1", where: 'Hallway Sideboard' },
      { id: 'petMiso', done: this.steps.petMiso, act: 'Act I', title: 'Pet Miso the cat', where: 'Following Miso' },
      { id: 'closet', done: this.steps.closet, act: 'Act II', title: 'Customize look in Closet', where: 'Bedroom Wardrobe' },
      { id: 'clean100', done: this.steps.clean100, act: 'Act II', title: 'Tidy bedroom to 100%', where: 'Bedroom Bins & Tray' },
      { id: 'radio', done: this.steps.radio, act: 'Act III', title: 'Tune bedside Lo-Fi Radio', where: 'Bedroom Nightstand' },
      { id: 'laptop', done: this.steps.laptop, act: 'Act III', title: 'Boot ChillOS on laptop', where: 'Bedroom Desk' },
      { id: 'dayBird', done: this.steps.dayBird, act: 'Act IV', title: 'Snap any garden bird', where: 'Bedroom Window' },
      { id: 'ledger', done: this.steps.ledger, act: 'Act V', title: "Read Eli's Field Ledger", where: 'Living Room Table' },
      { id: 'kettle', done: this.steps.kettle, act: 'Act V', title: 'Boil the Copper Kettle', where: 'Kitchen Hob' },
      { id: 'owlBird', done: this.steps.owlBird, act: 'Act V', title: 'Snap Night Owl in Rainy Night', where: 'Mood [3] + Window' }
    ];
  }

  getObjectiveText() {
    const { done, total } = this.getProgress();
    if (this.flags.has('finale')) return 'Free Play · Elmwood House Restored';
    if (done === total) return `[${done}/${total}] Rest on the Living Room sofa [E]`;
    if (!this.steps.note1) return `[${done}/${total}] Act I · Find Note #1 in the Hallway`;
    if (!this.steps.petMiso) return `[${done}/${total}] Act I · Pet Miso to earn her trust`;
    if (!this.steps.closet) return `[${done}/${total}] Act II · Open the Bedroom Closet [E]`;
    if (!this.steps.clean100) return `[${done}/${total}] Act II · Tidy the bedroom to 100%`;
    if (!this.steps.radio) return `[${done}/${total}] Act III · Tune the bedside Lo-Fi Radio`;
    if (!this.steps.laptop) return `[${done}/${total}] Act III · Open ChillOS on the desk laptop`;
    if (!this.steps.dayBird) return `[${done}/${total}] Act IV · Snap a garden bird out the window`;
    if (!this.steps.ledger) return `[${done}/${total}] Act V · Read Eli’s Ledger (Living Room)`;
    if (!this.steps.kettle) return `[${done}/${total}] Act V · Put the Copper Kettle on (Kitchen)`;
    if (!this.steps.owlBird) return `[${done}/${total}] Act V · Switch to Rainy Night [3] & snap the Owl`;
    return `[${done}/${total}] Rest on the Living Room sofa [E]`;
  }

  _notify() {
    if (this.onObjectiveChange) this.onObjectiveChange(this.getObjectiveText());
  }

  _sayOnce(flag, lines) {
    if (this.flags.has(flag)) return false;
    this.flags.add(flag);
    this.box.enqueue(lines);
    this._notify();
    return true;
  }

  startPrologue() {
    this._sayOnce('prologue', [
      {
        speaker: 'narrator',
        text: 'Elmwood House sat quiet for three winters after Eli Rowan—luthier, bird-listener, and keeper of dusty cassette tapes—locked the study and vanished down the coast road.'
      },
      {
        speaker: 'you',
        text: 'The deed says everything inside is mine now. First stop: check the hallway for whatever Eli left by the front door.'
      }
    ]);
  }

  onEnterRoom(roomId) {
    if (this.visitedRooms.has(roomId)) return;
    this.visitedRooms.add(roomId);

    if (roomId === 'hallway') {
      this._sayOnce('room-hallway', [
        {
          speaker: 'narrator',
          text: 'Cedar floorboards creak softly beneath your feet. On the sideboard rests a sealed envelope stamped “TAPE I — FOR THE NEXT LISTENER.”'
        }
      ]);
    } else if (roomId === 'living') {
      this._sayOnce('room-living', [
        {
          speaker: 'narrator',
          text: 'Afternoon light washes across Eli’s listening room. His leather-bound Field Ledger lies open on the coffee table beside the north window.'
        }
      ]);
    } else if (roomId === 'kitchen') {
      this._sayOnce('room-kitchen', [
        {
          speaker: 'narrator',
          text: 'Copper pans, quiet tile, and a single tarnished kettle waiting on the hob—like Eli expected someone to brew tea again.'
        }
      ]);
    } else if (roomId === 'bathroom') {
      this._sayOnce('room-bathroom', [
        {
          speaker: 'narrator',
          text: 'Cool glass, lavender soap, and a warm vanity lamp illuminating the mirror.'
        }
      ]);
    } else if (roomId === 'backyard') {
      this._sayOnce('room-backyard', [
        {
          speaker: 'narrator',
          text: 'Evening air greets you past the cedar deck. String lights hum softly overhead while the stone firepit crackles beyond the garden path.'
        }
      ]);
    }
  }

  readMayaLetter() {
    this.steps.note1 = true;
    this._sayOnce('clue-note1', [
      {
        speaker: 'note',
        text: '“If you’re reading this, Miso finally picked someone worthy. My daughter Nora stopped writing after our last winter here—I hid her melody across the house so whoever listens next can finish it.”'
      },
      {
        speaker: 'note',
        text: '“Start small: earn Miso’s trust, pick an outfit from the closet, clear the bedroom floor, wake the radio and laptop, photograph our birds, check my ledger, and boil tea for the night.”'
      }
    ]) || this.box.enqueue([
      { speaker: 'note', text: '“Earn Miso’s trust, clear the house, record the birds—and play Nora’s melody on Rainy Night.”' }
    ]);
    this._notify();
    this._checkReady();
  }

  onPetCat() {
    const first = !this.steps.petMiso;
    this.steps.petMiso = true;
    if (first) {
      this._sayOnce('event-pet-cat', [
        {
          speaker: 'miso',
          text: 'Mrrrr-purrr... (Miso leans up into your hand, eyes half-closed, rubbing her chin softly against your wrist.)'
        },
        {
          speaker: 'you',
          text: 'Hey there, little guardian. Guess I’m officially part of Elmwood House now.'
        }
      ]);
    }
    this._notify();
    this._checkReady();
  }

  onOpenCloset() {
    const first = !this.steps.closet;
    this.steps.closet = true;
    if (first) {
      this._sayOnce('event-closet', [
        {
          speaker: 'narrator',
          text: 'The wardrobe hinges sigh open—fresh cedar, folded sweaters, and room paint swatches Eli kept tucked inside. Make this home yours.'
        }
      ]);
    }
    this._notify();
    this._checkReady();
  }

  onRadioToggle(isOn) {
    if (!isOn) return;
    const first = !this.steps.radio;
    this.steps.radio = true;
    if (first) {
      this._sayOnce('event-radio', [
        {
          speaker: 'note',
          text: '“Note #2 (scratched on the dial): Chords tuned to Fmaj9 — rain makes them warmer.”'
        }
      ]);
    }
    this._notify();
    this._checkReady();
  }

  onLaptopOpen() {
    const first = !this.steps.laptop;
    this.steps.laptop = true;
    if (first) {
      this._sayOnce('event-laptop', [
        {
          speaker: 'narrator',
          text: 'The lid rises with a soft click. Eli’s old desktop—ChillOS—glows to life with Bird Gallery, Sound Mixer, and three homemade arcade games.'
        }
      ]);
    }
    this._notify();
    this._checkReady();
  }

  onCleanProgress(percent) {
    if (percent >= 50) {
      this._sayOnce('event-clean-50', [
        {
          speaker: 'you',
          text: 'Halfway cleared. Funny how every mug and hoodie feels less like someone else’s mess and more like starting fresh.'
        }
      ]);
    }
    if (percent >= 100) {
      this.steps.clean100 = true;
      this._sayOnce('event-clean-100', [
        {
          speaker: 'narrator',
          text: 'Spotless. The lids snap neatly shut, dishes line the cedar tray, and the bedroom breathes easy again.'
        }
      ]);
      this._notify();
      this._checkReady();
    }
  }

  onBirdPhoto(speciesId, commonName) {
    this.birdsSeen.add(speciesId);
    const firstDay = !this.steps.dayBird;
    this.steps.dayBird = true;
    if (firstDay) {
      this._sayOnce('event-first-bird', [
        {
          speaker: 'note',
          text: `“Note #3: First frame captured (${commonName}). Birds stay longest when the room is quiet.”`
        }
      ]);
    }
    if (speciesId === 'owl') {
      this.steps.owlBird = true;
      this._sayOnce('event-owl', [
        {
          speaker: 'ledger',
          text: 'You captured the Night Owl! Her amber eyes glint through the rain—the very bird Eli always swore carried Nora’s letters back north.'
        }
      ]);
    }
    this._notify();
    this._checkReady();
  }

  readClaraJournal() {
    this.steps.ledger = true;
    this._sayOnce('clue-ledger', [
      {
        speaker: 'ledger',
        text: '“Dec 4 — Nora taught me that silence isn’t empty; it’s just waiting for rain and one honest chord. If you ever boil the kettle and wait for the Owl, play the last song from the sofa.”'
      }
    ]) || this.box.enqueue([
      { speaker: 'ledger', text: '“When the kettle whistles and the Owl visits the rain, rest on the sofa and listen.”' }
    ]);
    this._notify();
    this._checkReady();
  }

  startKettle() {
    this.steps.kettle = true;
    this._sayOnce('clue-kettle', [
      {
        speaker: 'note',
        text: '“Note #4 (taped beneath the kettle lid): Two slices of lemon, one curl of ginger. Don’t drink it cold!”'
      }
    ]) || this.box.enqueue([
      { speaker: 'narrator', text: 'Soft steam curls upward from the copper kettle.' }
    ]);
    this._notify();
    this._checkReady();
  }

  inspectMirror() {
    this.bonus.mirror = true;
    this._sayOnce('clue-mirror', [
      {
        speaker: 'narrator',
        text: 'Condensation reveals a faint message traced by an old fingertip in the corner: “Be kind to yourself in quiet houses.”'
      }
    ]) || this.box.enqueue([
      { speaker: 'you', text: 'Feeling clear-headed and ready.' }
    ]);
  }

  onMoodSwitch(moodId) {
    if (moodId === 'rainy') {
      this.bonus.rainyNight = true;
      this._sayOnce('event-rainy', [
        {
          speaker: 'narrator',
          text: 'Steady rain drums against Elmwood’s glass. Head to the bedroom window—the Night Owl is finally gliding in.'
        }
      ]);
    }
  }

  _checkReady() {
    const { done, total } = this.getProgress();
    if (done === total && !this.flags.has('ready-finale')) {
      this.flags.add('ready-finale');
      this.box.enqueue([
        {
          speaker: 'narrator',
          text: 'Every tape note is gathered. The kettle steams, Miso purrs, and rain silver-lines the glass. Sit on the Living Room sofa to play the finale.'
        }
      ]);
      this._notify();
    }
  }

  tryTriggerFinale() {
    const { done, total } = this.getProgress();
    if (done < total) {
      this.box.enqueue([
        {
          speaker: 'you',
          text: `The sofa feels soft already (${done}/${total} story notes gathered). I’ll finish exploring before playing the final tape.`
        }
      ]);
      return false;
    }
    if (!this.flags.has('finale')) {
      this.flags.add('finale');
      this.box.enqueue([
        {
          speaker: 'narrator',
          text: 'You press play on the living room cassette deck. Soft guitar harmonies fill Elmwood House as Miso curls warm against your knees.'
        },
        {
          speaker: 'note',
          text: '“If this tape reaches you, Nora—I kept the lamp warm and the kettle ready. And to whoever opened the house for her: thank you for making it sing again.”'
        },
        {
          speaker: 'narrator',
          text: 'A car pulls softly up the gravel lane outside. Two headlights flicker warmly through the rain. Act VI Complete — Elmwood House is yours.'
        }
      ]);
      this._notify();
      return true;
    }
    this.box.enqueue([{ speaker: 'narrator', text: 'Rain taps peacefully against the glass as Nora’s melody loops softly.' }]);
    return false;
  }

  reset() {
    this.flags.clear();
    this.visitedRooms = new Set(['bedroom']);
    this.birdsSeen.clear();
    Object.keys(this.steps).forEach((k) => (this.steps[k] = false));
    this.bonus.mirror = false;
    this.bonus.rainyNight = false;
    this._notify();
  }
}
