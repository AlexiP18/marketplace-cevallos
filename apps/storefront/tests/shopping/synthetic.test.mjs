import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import ts from 'typescript';

const code = ts.transpileModule(
    readFileSync(new URL('../../src/features/shopping/audio/synthetic.ts', import.meta.url), 'utf8'),
    {compilerOptions: {module: ts.ModuleKind.ESNext}},
).outputText;

const load = suffix => import(`data:text/javascript;base64,${Buffer.from(`${code}\n//${suffix}`).toString('base64')}`);

test('native feedback uses soft acoustic envelopes, lowpass filtering and vibration without network audio', async () => {
    const frequencies = [];
    const waveforms = [];
    const durations = [];
    const peakGains = [];
    const filterCutoffs = [];
    const filterTypes = [];
    const gainConnections = [];
    const vibrations = [];

    const originalNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
    const originalAudio = globalThis.AudioContext;

    const destinationToken = {kind: 'destination'};
    const filterToken = {
        type: '',
        frequency: {
            setValueAtTime(value) {
                filterCutoffs.push(value);
            },
        },
        connect(target) {
            assert.equal(target, destinationToken);
        },
    };

    globalThis.AudioContext = class {
        currentTime = 1;
        destination = destinationToken;
        resume() {
            return Promise.resolve();
        }
        createBiquadFilter() {
            return new Proxy(filterToken, {
                set(target, prop, value) {
                    if (prop === 'type') filterTypes.push(value);
                    target[prop] = value;
                    return true;
                },
            });
        }
        createOscillator() {
            let start;
            return {
                type: 'sine',
                frequency: {
                    setValueAtTime(value) {
                        frequencies.push(value);
                    },
                },
                connect() {
                    waveforms.push(this.type);
                },
                start(value) {
                    start = value;
                },
                stop(value) {
                    durations.push(value - start);
                },
            };
        }
        createGain() {
            return {
                gain: {
                    setValueAtTime() {},
                    linearRampToValueAtTime(value) {
                        peakGains.push(value);
                    },
                    exponentialRampToValueAtTime() {},
                },
                connect(target) {
                    gainConnections.push(target);
                },
            };
        }
    };

    Object.defineProperty(globalThis, 'navigator', {
        configurable: true,
        value: {
            vibrate(value) {
                vibrations.push(value);
            },
        },
    });

    try {
        const {synthesize} = await load('supported');
        synthesize('click');
        synthesize('success');
        synthesize('error');

        assert.deepEqual(frequencies, [520, 587.33, 880, 310, 230]);
        assert.deepEqual(waveforms, ['sine', 'sine', 'sine', 'triangle', 'triangle']);
        assert.deepEqual(filterTypes, ['lowpass', 'lowpass', 'lowpass']);
        assert.deepEqual(filterCutoffs, [1800, 1800, 1800]);
        assert.equal(gainConnections.length, 5);
        for (const [i, expected] of [0.032, 0.055, 0.085, 0.065, 0.095].entries()) {
            assert.ok(Math.abs(durations[i] - expected) < 0.00001);
        }
        assert.deepEqual(peakGains, [0.028, 0.032, 0.032, 0.03, 0.03]);
        assert.deepEqual(vibrations, [25, [40, 30, 40]]);

        globalThis.AudioContext = class {
            currentTime = 1;
            destination = destinationToken;
            resume() {
                return Promise.resolve();
            }
            createOscillator() {
                return {frequency: {setValueAtTime() {}}, connect() {}, start() {}, stop() {}};
            }
            createGain() {
                return {
                    gain: {setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}},
                    connect(target) {
                        assert.equal(target, destinationToken);
                    },
                };
            }
        };
        const minimal = await load('no-filter');
        assert.doesNotThrow(() => minimal.synthesize('click'));

        globalThis.AudioContext = undefined;
        const unsupported = await load('unsupported');
        assert.doesNotThrow(() => unsupported.synthesize('success'));
    } finally {
        globalThis.AudioContext = originalAudio;
        if (originalNavigator) Object.defineProperty(globalThis, 'navigator', originalNavigator);
        else delete globalThis.navigator;
    }
});
