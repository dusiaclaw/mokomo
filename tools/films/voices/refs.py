# Makes the reference voices of the films with Kokoro (invented, mixed from its stock voices). Run in the Lucky Starr folder tools/voices: .venv\Scripts\python <this file> <this folder> [speaker ...]
import sys; sys.path.insert(0, '.')
import chatter, soundfile as sf
CAST = {
 'narrator': ({'voice': 'bm_george:60,bm_lewis:40', 'speed': .93}, ["Good evening, my dear friends. Sit down and make yourselves comfortable, because tonight I will tell you a story.", "It begins a very long time ago, on a small green island in the middle of the sea."]),
 'bloom': ({'voice': 'bf_emma:50,af_heart:50', 'speed': 1.05, 'pitch': 1.5}, ["Oh, how wonderful that you are here! Come in, come in, and mind the flower pots!", "I have been in the garden since sunrise, and look, the first tomatoes are red. Isn't that lovely?"]),
 'brawl': ({'voice': 'am_fenrir:60,am_onyx:40', 'speed': 1.0, 'pitch': -2}, ["Welcome to my gym, my friend! Hang up your coat and show me those muscles!", "First we warm up, then we train, and after that we eat an enormous bowl of soup."]),
 'fairy': ({'voice': 'bf_lily:50,af_sky:50', 'speed': 1.0, 'pitch': 2}, ["Oh, did you see that? A shooting star, right above the tower! Quick, make a wish!", "I made one too, but I must not tell you, or it will never come true."]),
 'sky': ({'voice': 'am_puck:70,am_liam:30', 'speed': 1.07, 'pitch': 1.5}, ["Hey, up here! Can you feel that wind? What a perfect day for flying!", "Hold the string tight, run as fast as you can, and then, well, just let go!"]),
 'psychic': ({'voice': 'bf_isabella', 'speed': .93, 'pitch': -.5}, ["Ah, there you are. I knew that you would come today, at exactly this hour.", "Look through the telescope, and tell me quietly what you can see up there."]),
 'ghost': ({'voice': 'bm_fable:70,bm_daniel:30', 'speed': .92, 'pitch': -1}, ["Good evening. Did you hear that noise? No? Then it was probably only the stairs.", "Please come in and close the door behind you. I have just made some tea."]),
 'ember': ({'voice': 'am_onyx:50,bm_george:50', 'speed': .93, 'pitch': -3.5}, ["Come closer to the fire and warm your hands. The iron is almost ready.", "A good blacksmith needs strong arms, much patience, and a very large bucket of water."]),
}
for n in sys.argv[2:] or CAST: c, t = CAST[n]; x = chatter.reference(c, t); sf.write(f'{sys.argv[1]}/{n}.wav', x, 24000); print(n, round(len(x) / 24000, 1), 's')
