import { useUserStore } from '@/stores/userStore';

export default function SettingsPage() {
  const { preferences, updatePreferences } = useUserStore();

  return (
    <div className="min-h-full bg-ash-black">
      {/* Content */}
      <main className="max-w-4xl mx-auto px-6 py-8">
        <div className="space-y-8">
          {/* Appearance Section */}
          <section className="bg-ash-darker rounded-2xl p-6 border border-ash-gray">
            <h2 className="text-lg font-semibold mb-4">Appearance</h2>

            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <label className="font-medium">Theme</label>
                  <p className="text-sm text-ash-muted">Choose your preferred theme</p>
                </div>
                <select
                  value={preferences.theme}
                  onChange={(e) => updatePreferences({ theme: e.target.value as 'dark' | 'light' | 'system' })}
                  className="bg-ash-dark border border-ash-gray rounded-lg px-4 py-2"
                >
                  <option value="dark">Dark</option>
                  <option value="light">Light</option>
                  <option value="system">System</option>
                </select>
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <label className="font-medium">Reduce Animations</label>
                  <p className="text-sm text-ash-muted">Minimize motion for accessibility</p>
                </div>
                <button
                  onClick={() => updatePreferences({ reduceAnimations: !preferences.reduceAnimations })}
                  className={`w-12 h-6 rounded-full transition-colors ${
                    preferences.reduceAnimations ? 'bg-accent-primary' : 'bg-ash-gray'
                  }`}
                >
                  <div
                    className={`w-5 h-5 bg-white rounded-full transition-transform ${
                      preferences.reduceAnimations ? 'translate-x-6' : 'translate-x-0.5'
                    }`}
                  />
                </button>
              </div>
            </div>
          </section>

          {/* Voice Section */}
          <section className="bg-ash-darker rounded-2xl p-6 border border-ash-gray">
            <h2 className="text-lg font-semibold mb-4">Voice & Audio</h2>

            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <label className="font-medium">Voice Input</label>
                  <p className="text-sm text-ash-muted">Enable voice commands</p>
                </div>
                <button
                  onClick={() => updatePreferences({ voiceEnabled: !preferences.voiceEnabled })}
                  className={`w-12 h-6 rounded-full transition-colors ${
                    preferences.voiceEnabled ? 'bg-accent-primary' : 'bg-ash-gray'
                  }`}
                >
                  <div
                    className={`w-5 h-5 bg-white rounded-full transition-transform ${
                      preferences.voiceEnabled ? 'translate-x-6' : 'translate-x-0.5'
                    }`}
                  />
                </button>
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <label className="font-medium">Sound Effects</label>
                  <p className="text-sm text-ash-muted">Play sounds for interactions</p>
                </div>
                <button
                  onClick={() => updatePreferences({ soundEnabled: !preferences.soundEnabled })}
                  className={`w-12 h-6 rounded-full transition-colors ${
                    preferences.soundEnabled ? 'bg-accent-primary' : 'bg-ash-gray'
                  }`}
                >
                  <div
                    className={`w-5 h-5 bg-white rounded-full transition-transform ${
                      preferences.soundEnabled ? 'translate-x-6' : 'translate-x-0.5'
                    }`}
                  />
                </button>
              </div>
            </div>
          </section>

          {/* About Section */}
          <section className="bg-ash-darker rounded-2xl p-6 border border-ash-gray">
            <h2 className="text-lg font-semibold mb-4">About</h2>

            <div className="space-y-2 text-sm text-ash-muted">
              <p>ASH - Advanced AI Assistant</p>
              <p>Version 0.1.0</p>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
