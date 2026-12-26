# Redline GP

[Race on GitHub Pages](https://parvgotnerfed-dev.github.io/redline-gp/)

An original single-seater racing game for modern browsers with a WebGL 2 renderer and a simplified software fallback. The 5.842 km Porto Azzurro circuit has elevation changes, chicanes, a covered straight, and nine barrier sites per lap. Race 1, 3, 5 or 8 laps.

Use the arrows to cycle through six circuits or tap the outline to compare layouts and lap lengths. Konkan Ridge (7.146 km) links mountain bends and steep elevation changes. Kutch Run (6.740 km) crosses salt flats with a long opening straight.

Choose **Day**, **Night** or **Monsoon** below the circuit. The host sets conditions for the whole room, including rematches. Your selection is saved for solo races and rooms you host. Night races use floodlights, illuminated barriers and red rear lights.

**Monsoon** brings rain, tyre spray and reduced grip on all six circuits. Braking and turning share the tyres’ available grip. Holding the brakes at high speed can lock the wheels, especially while cornering or riding a kerb. Brake earlier on the straight and ease off before turning. If the car slides, release the brake to let the tyres recover. Wet lap records are saved separately for each circuit.

## Driving

Use W or Up to accelerate, S / Down / Space to brake, and A / D or Left / Right to steer. Tap to adjust your line. Gentle bends need a little more manual steering, with extra assistance as you approach the grip limit. Hold the wheel into longer corners. Slow before turning in and let the tyres recover grip. The yellow chevrons mark the open side of each obstruction. Hitting a barrier drops speed by 75%. Contact with the outside wall costs 65%. Rear-ending another car costs the trailing driver speed. Going wide adds drag.

Press C to switch between the chase camera and cockpit. Esc opens the race menu. Touch controls work simultaneously with both thumbs. On phones the game requests fullscreen and landscape orientation when you select a race mode. If the browser blocks orientation lock, the game rotates the layout and steering input together. Tap the expand icon on the home screen, starting grid or race HUD to retry fullscreen. If your mobile browser blocks it, try **Add to Home Screen** and launch the game from the new icon. Browser controls may remain visible on unsupported devices. Haptics depend on browser support.

Mobile defaults to the wheel. Tap the steering switch beside the camera during a race, or choose **Arrows** or **Steering wheel** before a Grand Prix or online race, in Settings, or in the race menu. The choice is saved on this device. Turn the rim with your left thumb or slide the hub sideways. A quarter turn gives full lock. Release to centre the wheel. Use your right thumb for gas or brake. Keyboard controls stay active, and local split-screen uses the keyboard.

At full speed the V8 mixes two independently crossfaded layers from the engine recording. Their tone varies with throttle and speed, with short reflections near walls and inside the tunnel. Returning to the throttle quickly after braking briefly lifts the V8 note and widens the camera view. Reduced motion disables the camera change. Acceleration and grip stay the same.

If frame rate stays low, the game temporarily reduces the resolution of the track and cars. Instruments and touch controls stay sharp. The game restores resolution as performance recovers.

## Damage and retirement

The fill inside the car at the lower right shows remaining condition. It drains from the nose to the rear wing with each impact. The fill starts white, turns amber at 50% damage and turns red at 76%. The red outline stays visible at 100% damage. On touch screens it sits just above the accelerator. Every car starts each race at 100% condition. Low-speed taps below about 65 km/h do no lasting damage. Hit severity rises with speed. A full-speed barrier collision costs 22 condition points at most, an outside wall costs up to 18, and a rear-end collision costs the trailing car up to 14 based on relative speed. Side contact costs at most 3. Each car recovers 10 points between laps.

At 50% condition smoke appears. Below that threshold power and top speed gradually fall. Below 25% the exhaust catches fire. At zero the car explodes and retires (DNF), earns no points and stops interacting with traffic. After the wreck animation, the camera follows a driver still racing. Online, use the on-screen arrows, ← / → or A / D to switch drivers. The speed, gear, damage, map and standings follow that driver. Press C or tap the camera to change views. In split-screen, the retired driver gets a second angle on the surviving car. Keep the host tab in the foreground until results appear.

## Multiplayer

For two drivers at one computer, choose **Split-screen**. The left driver uses WASD and the right driver uses arrows. Both sides have separate cameras, warnings and timing. Local head-to-head races do not award garage points.

Select Multiplayer, enter a driver name and create a room. Share the five-character code or the invite URL. Start with 2–6 drivers. Keep the host tab open and in the foreground. All physics, collisions and classification run on the host, with client-side motion prediction. Opening a menu during an online race leaves the clock running. A disconnected driver retires. The remaining drivers have 60 seconds to finish after the winner. The host leaving closes the session.

Guests draw the field on a shared timeline about 50 ms behind the estimated host clock to smooth uneven arrivals. The game predicts local control response and limits coasting without updates to 100 ms. After a longer interruption, cars wait for new positions. Hosts send up to 30 compact updates per second, with full updates for older clients. Refresh both tabs before joining to use the latest version.

Choose **Rematch** on the results screen to vote for another race in the same room. The count shows how many connected drivers are ready. Tap **Ready** to cancel your vote. When everyone still connected is ready (at least two drivers), a fresh countdown starts with the same distance and cars. In split-screen, **Rematch** restarts immediately.

PeerJS uses its public signalling service to establish direct WebRTC connections. Restrictive firewalls or NAT can prevent a connection. There is no dedicated game server, account sync or competitive anti-cheat service.

## Grand Prix

Each Grand Prix has eight cars including yours. Seven AI rivals draw different F1 surnames. The fastest qualifiers start in the front rows, and their names and form change from race to race. The table shows the target laps for the seven AI cars in pace order. Traffic, overtakes and impacts affect the times on the results screen.

| Difficulty | P1 | P2 | P3 | P4 | P5 | P6 | P7 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Easy | 1:20 | 1:23 | 1:26 | 1:29 | 1:32 | 1:35 | 1:38 |
| Medium | 1:15 | 1:16 | 1:17 | 1:18 | 1:19 | 1:20 | 1:21 |
| Hard | 1:10 | 1:13 | 1:15 | 1:17 | 1:19 | 1:21 | 1:23 |

The five red lights come on one second apart. Hold the throttle to build revs and launch when the lights go out after a variable hold. The host sets the same countdown for all players. The start signal, victory fanfare and individual taps as the standings appear are original effects mixed in the browser.

The AI follows the same grip and impact rules as the player. A fixed 120 Hz simulation interpolates the exact finish-line crossing within each step and displays the result to milliseconds. Race time starts at lights out. Lap timing starts at the line. The final table includes best laps and gaps to the winner. Any remaining AI drivers are simulated to the flag when you finish.

Finishing earns points based on place and distance. Higher AI difficulty and a clean run earn extra points. Spend them in Garage. Choose from 12 liveries, 8 sets of car wheels and 8 steering wheels, all with identical driving parameters. Use **Garage → Wheels** for car wheels. Select **On car** to check a set against your livery. Factory and Scarlet are free. Equipping a set changes all four wheels. **Garage → Steering** changes the steering wheel separately. The original Redline and the Apex wheel are free. New steering wheels appear on the touch control and in the cockpit. Your profile, points, preferences, wheels and cars are stored in this browser's local storage. Clearing site data resets them.

## Development

Serve the project root over HTTP, for example with `python3 -m http.server 8080`. Runtime dependencies are included. Run `npm ci` and `npm run build` to regenerate the bundled vendor module. Run `npm test` for driving, classification, AI and multiplayer playback checks. Push to main for GitHub Pages.

## Credits

The V8 layer uses [BCR F1 Car 14.wav](https://freesound.org/people/LG/sounds/77914/) by [LG](https://freesound.org/people/LG/), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The 2009 Renault F1 field recording was excerpted, converted to mono, filtered, resampled, crossfaded and looped. Playback pitch, mixing, wind, impacts and interface effects are calculated in the game.

Includes Three.js, PeerJS and related dependencies. Barlow, Barlow Condensed and Orbitron are distributed under the SIL Open Font License. See [third-party notices](LICENSES.txt). This independent project has no affiliation with any racing series or team.
