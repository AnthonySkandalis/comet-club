// The things people get asked to draw. Each line is three that look alike with half the lights off, which is
// the whole joke. Every day is dealt from the whole list, so changing it in any way rewrites the days that people
// have already played. More words? Make a second list, and have it take over from some day on.
export const FAMILIES = `
cat,fox,wolf
owl,penguin,chicken
rabbit,donkey,kangaroo
dog,sheep,pig
horse,giraffe,camel
elephant,teapot,watering can
mouse,hedgehog,beetle
snake,worm,rope
snail,shell,lollipop
fish,whale,submarine
shark,dolphin,boomerang
octopus,jellyfish,spider
crab,scorpion,lobster
duck,swan,flamingo
butterfly,bow tie,candy
bee,fly,ladybug
dragon,dinosaur,crocodile
turtle,helmet,igloo
frog,monkey,bear
bat,umbrella,tent
apple,cherry,bomb
banana,moon,canoe
pear,avocado,light bulb
carrot,ice cream,party hat
pizza,cheese,watermelon
burger,sandwich,cake
egg,potato,lemon
mushroom,lamp,broccoli
grapes,corn,pineapple
cup,bucket,flowerpot
bottle,vase,bowling pin
wine glass,trophy,hourglass
spoon,racket,mirror
fork,rake,broom
knife,sword,feather
doughnut,wheel,button
guitar,violin,frying pan
key,saw,toothbrush
scissors,glasses,bicycle
hammer,axe,flag
ladder,fence,railway
house,envelope,birdhouse
castle,crown,tulip
rocket,pencil,lighthouse
car,bus,train
tractor,truck,tank
plane,bird,helicopter
ship,bath,shoe
balloon,parachute,kite
anchor,arrow,hook
chair,stairs,bed
table,bridge,bench
sun,flower,lion
star,starfish,snowflake
heart,strawberry,leaf
cloud,tree,brain
mountain,volcano,pyramid
hand,glove,cactus
foot,sock,boot
hat,UFO,bell
shirt,dress,trousers
ear,nose,question mark
eye,mouth,rugby ball
ghost,skull,mask
robot,television,toaster
phone,door,book
camera,suitcase,radio
snowman,teddy bear,baby
pirate,witch,clown
nail,screw,drill
whistle,pipe,tap
goal,gate,window
dice,present,puzzle
toilet,armchair,sink
pram,wheelbarrow,trolley
coat hanger,moustache,seagull
rainbow,magnet,horseshoe
windmill,fan,propeller
ice skate,high heel,slipper
hot dog,sausage dog,caterpillar
trumpet,megaphone,saxophone
telescope,cannon,torch
spaghetti,nest,tornado
parrot,toucan,eagle
mermaid,seal,slug
candle,battery,lipstick
fishing rod,crane,streetlight
piano,laptop,typewriter
swing,hammock,seesaw
clock,compass,coin
planet,football,globe
fried egg,island,sombrero
comb,zip,centipede`.trim().split('\n').map((l) => l.split(','));
