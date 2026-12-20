// Every action the UI can run, in one list. Features register commands; the
// keyboard handler runs them by key and the command palette lists them.

/**
 * @typedef {object} Command
 * @property {string} id      unique, like "gallery.open"
 * @property {string} title   what the palette shows, like "Open the feeling gallery"
 * @property {string} [group] palette heading, like "Feelings"
 * @property {string} [key]   one key that runs it (shown upper case), like "g"
 * @property {string} [keys]  label for the shortcut when it is not one key, like "1 to 0"
 * @property {() => void} run
 * @property {() => boolean} [when] hide and disable the command while this is false
 */

export function createCommands() {
  /** @type {Map<string, Command>} */
  const map = new Map();
  const watchers = new Set();
  const changed = () => watchers.forEach((fn) => fn());
  const live = (c) => !c.when || c.when();
  return {
    /** Add (or replace) a command. Returns a function that removes it. */
    register(cmd) {
      if (!cmd || !cmd.id || typeof cmd.run !== 'function') throw new Error('feeling-bot: a command needs an id and run()');
      map.set(cmd.id, { group: 'General', ...cmd, key: cmd.key ? String(cmd.key).toLowerCase() : undefined });
      changed();
      return () => {
        if (map.get(cmd.id)?.run === cmd.run) map.delete(cmd.id);
        changed();
      };
    },
    /** Commands that can run now, in the order they were added. */
    list() {
      return [...map.values()].filter(live);
    },
    get(id) {
      return map.get(id) || null;
    },
    /** Run a command by id. Returns false if it is missing or disabled. */
    run(id) {
      const c = map.get(id);
      if (!c || !live(c)) return false;
      c.run();
      return true;
    },
    /** The live command bound to a key ("g", "?"), or null. */
    byKey(key) {
      const k = String(key).toLowerCase();
      for (const c of map.values()) if (c.key === k && live(c)) return c;
      return null;
    },
    /** Call fn whenever the list changes. Returns an unsubscribe function. */
    onChange(fn) {
      watchers.add(fn);
      return () => watchers.delete(fn);
    },
  };
}
