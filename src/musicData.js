
// Original songs. Every entry is a track on the album "Where The Angels Burn"
// (Spotify album 2138PDwIbHrWitAecJMAz3, released 2024-12-12 per Spotify; all 12 track IDs below
// were checked against Spotify's public embed metadata on 2026-12-10).
//
// `id` is the URL (/music/<id>): never change it. Newer releases (FRM, 111, Beautiful Tragedy)
// come from Spotify through src/data/useReleases.js; lyrics/videos for them go in
// src/data/releaseExtras.js. Pages must read `spotifyLink` (`spotifyUrl` is an alias added below).
export const ALBUM_WHERE_THE_ANGELS_BURN = {
  id: "2138PDwIbHrWitAecJMAz3",
  title: "Where The Angels Burn",
  type: "album",
  releaseDate: "2024-12-12",
  spotifyLink: "https://open.spotify.com/album/2138PDwIbHrWitAecJMAz3",
  cover: "/album.jpeg",
};

const rawOriginalReleases = [
    {
      id: 'nothing-left',
      title: 'Nothing Left',
      cover: '/song1.webp',
      youtubeId: 'ZX65Zwrz6nE',
      spotifyLink: 'https://open.spotify.com/track/0fIvbdXBA3g2xlSPWlSJw5?si=3538b6c6f6a647fb',
      lyrics:  `Fuck!
      Sycophants surround the throne
      Crying vices of the broken
      Saints pray while the knots fray
      Ingratiation of the Holy
      False lives of the steeple people
      Vanity eyes and lies well crafted
      A futile fight against omniscience
      Don′t deny or hide or fight the evidence
      Don't deny or hide or fight the evidence
      Walls like water falls might drown us out
      Black night, martyrs call bites down and out
      Seeking another life and one last breath
      Use up my everything ′til there's nothing left
      Taciturn to learn the language
      Manipulate to create no anguish
      Build it up with a weak foundation
      Fuck with dead celebrations
      You chose this life
      Not of wit but cries
      So say your prayers but know
      God may be your only foe
      Walls like water falls might drown us out
      Black night, martyrs call bites down and out
      Seeking another life and one last breath
      Use up my everything 'til there′s nothing left`
    },
    {
      id: 'two-weeks',
      title: 'Two Weeks Past',
      cover: '/song2.webp',
      youtubeId: 'xcnEVDEvsYM',
      spotifyLink: 'https://open.spotify.com/track/0I6N2xDrVjGIrKGr9wLST5?si=2f4f33099eb14ba7',
      lyrics: `The past two weeks or so have been
Bringing on some change
Can't really tell if any of it matters
Light a flame to the sage
Smoking out all the things that shatter
But I got carried away
Now I'm crossed and I hope I cross your mind
The tapestry ends in a fray just like everything in time

I hate all the things that come to me
'Cause they're never real
And I'm sick and tired of always waiting, I'm waiting on something new
Just to say, “It's going good, it's going great!”

And then the collapse
Of everything that we had
Two weeks past
And it never really hurt that bad
Until you told me 
I never thought you'd move on so fast
Awoo oo oo 

The past two weeks or so have been
Pulling at my heart
Still beating but will soon be beaten apart 
Another hazy room
One after another of my sweet think drinking of you
And I know that I fucked up
Oh oh oh oh
But I swear that it's all love 
When I say…

I hate all the things that come to me
'Cause they're never real
And I'm sick and tired of always waiting, I'm waiting on something new
Just to say, “It's going good, it's going great!”

And then the collapse
Of everything that we had
Two weeks past
And it never really hurt that bad
Until you told me 
I never thought you'd move on so fast
Awoo oo oo 

The past two weeks or so have been hard
`
    },
    {
      id: 'flies',
      title: 'Flies of Desire',
      cover: '/song3.webp',
      youtubeId: 'lRrqljLXCpE',
      spotifyLink: 'https://open.spotify.com/track/0k409Atjrca50Z3Xh1yqjM?si=bfc196a258f2493e',
      lyrics:  `She wears angels on her skin
      I've known her since before they've been
      The moths of death and flies of desire
      Every inch of her inspired
      I want to see her there naked
      I wanna slide right in and take it
      'Cause in the end, you're all that I have
      The other half of my body collapsed
      Take it all, leave me nothing
      I'll always find something to use
      To forgive you over again
      To forgive you over again
      To forgive you over again
      Knock me down still I return
      Apologize covered in dirt
      Loyal like the dog still beaten
      If you give me just one good reason to stay
      'Cause in the end, you're all that I have
      The other half of my body collapsed
      Take it all, leave me nothing
      I'll always find something to use
      To forgive you over again
      To forgive you over again
      To forgive you over again
      'Cause in the end, you're all that I have
      The other half of my body collapsed
      Take it all and leave me nothing
      I'll always find something to use
      To forgive you over again
      To forgive you over again
      To forgive you over again`
    },
    {
      id: 'naive',
      title: 'So Naive',
      cover: '/song4.webp',
      youtubeId: 'U9mwyeyay44',
      spotifyLink: 'https://open.spotify.com/track/1SM23CcbZiPr9cLLuAIp5G?si=568d0fddab0f41a8',
      lyrics: `Obviously I'm falling behind
Ain't nobody's fault but mine
Throw myself out, see if I care
Death of a soul that was never there
Cut yourself and taste the metal
Make it short, make it sweet
In the mirror, you see the devil
Lose yourself and your dignity
I tread where the eagles fly
Tearing up where the angels burn
Used to think that I'd never die
The darkest things I wish I'd never learn
Can I try, can I try again?
I'm so naive, or so I've heard
Red cloud over yonder
Cloud burst of rusted silver
Wicked souls on the horizon
The devil couldn't hold the grime in
You kid yourself-you'll never settle
For a taste of harmony
In the mirror, you see the devil
Lose yourself and your dignity
I tread where the eagles fly
Tearing up where the angels burn
Used to think that I'd never die
The darkest things I wish I'd never learn
Can I try, can I try again?
I'm so naive, or so I've heard
I tread where the eagles fly
Tearing up where the angels burn
Used to think that I'd never die
The darkest things, I wish I'd never learn
Can I try, can I try again?
I'm so naive, or so I've heard`
    },
    {
      id: 'temple',
      title: 'All of Your Life',
      cover: '/song5.webp',
      youtubeId: '6PxwAi-jbb0',
      spotifyLink: 'https://open.spotify.com/track/3NIZkTgcbwptZqnA308HYh?si=4e5a1e8c0801471d',
      lyrics:`Flesh and blood hit the floor
Speak like this and you will speak no more
Highway drive under the crimson moon
Through forces of nature that control you
And the crowd gets dull and fade
Can't fix yourself so find another way
Take a deep breath behind your cigarette
The ice we stand on is getting thin
Try to survive through the robbers in the rough
Barrell through the tide, sucking you in and cutting you up
'Cause all of your life you'll drive through changes
Polished through time, bearing through your changes
Flash ahead to your tomorrow
A bride in red and a vacant sorrow
You can never wash away your past endeavors
But if you try sometimes
Then the crowd gets dull and fade
Can't fix yourself so find another way
Take a deep breath behind your cigarette
Ooo, the floor we stand on is caving in
Try to survive through the robbers in the rough
Barrell through the tide sucking you in and cutting you up
'Cause all of your life you'll drive through changes
Polished through time bearing through your changes`
    },
    {
      id: 'vultures',
      title: 'Circling Vultures',
      cover: '/song6.webp',
      youtubeId: 'e0IpgEVjufA',
      spotifyLink: 'https://open.spotify.com/track/7BuAjUubEWjLHx1BseA6gu?si=012f5cc1ddd74ecf',
      lyrics:  `I hope my eyes don't drown in your sea
      I hope your heart still melts for me
      Like it did when we were young
      For you I'd carry the weight of the sun
      And the only thing I ask of you love is to be there when it's all gone
      
      The peace in my mind's fleeting free
      Let me hold you in the summer breeze
      I want it back like when we were young
      The words like broken glass on the tongue ohhhh
      And the only thing the only thing I ask of you love is to be there when it's all gone
      
      No eyes look at me from where I stand
      I'm a faulty image with shaky hands
      I dream so you live, I dream so you live
      Bring back a sense of place my dear
      Your arms were my home now I live in fear
      Drifiting closer and closer to black
      I'm so close to black
      
      No eyes look at me from where I stand
      I'm a faulty image with shaky hands
      I dream so you live, I dream so you live
      Bring back a sense of place my dear
      Your arms were my home now I live in fear
      Drifting closer and closer to black
      I'm so close to black
      
      I'm leaving now I'll be with you soon my love
      Circling vultures from below and above
      I levitate in a state of grace
      `
    },
    {
      id: 'cocaine',
      title: "(Like It's) Cocaine", // Spotify title; was "Cocaine"
      cover: '/song7.webp',
      youtubeId: 'dShoCY-OTYA',
      spotifyLink: 'https://open.spotify.com/track/2jVaqY1aG3MfcU9rHK96Ti?si=c38b71d594104e91',
      lyrics:`All the colors turn to one
The light in your eyes is the light in my sun
Voice like music in my head
Filling my vacant ear, painting me rose red
Enchanted by your garden
It's the only place I'd lay my heart in 'cause I wanted you
And I just can't remember
A second of my life the day before I met her soul
Can you see the light draped around you, like I do?
It gets so dark when I'm without you, my dear
The way you speak gets me on my feet like it's cocaine, cocaine
The way you speak gets me on my feet like it's cocaine
And I just can't handle this
'Cause without her I am irrelevant
Well maybe I am to blame
No, no I'm too blame because I get so fucking arrogant
So tell me what you want to hear
Before I let the final tear fall
Can you see the light draped around you, like I do?
It gets so dark when I'm without you, my dear
The way you speak gets me on my feet like it's cocaine, cocaine
The way you speak gets me on my feet like it's cocaine
Can you see the light draped around you, like I do?
It gets so dark when I'm without you, my dear
The way you speak gets me on my feet like it's cocaine, cocaine
The way you speak gets me on my feet like it's cocaine`
    },
    {
      id: 'inferno',
      title: 'My Own Inferno',
      cover: '/song8.webp',
      youtubeId: 'yHo4yehwOJc',
      spotifyLink: 'https://open.spotify.com/track/54efmELdOMhPsiwzobib46?si=d3a70693cbaa4073',
      lyrics: `In my own inferno
I see a lack of independence
I see a lack of reverence
For my god forsaken situation
Nobody knows
Where I've been
Or what I've seen
In this march toward death that's eating the life from me
Woah oh oh oh
Woah oh oh oh
Fight the wave the time is fleeting
What I'd give to know the feeling
To be the one I believe in
What's real and what's the reason?
Time is ticking and now mine has come
Lay bare all that I've done
I'm on fire the pain's too real
So welcome to my inferno
Where did all my time go?
I can't see the other side of twenty
Being much better even with company
I'm draining brown bottles until I feel empty enough
I'm letting go of everyone and everything
I've ever wanted seems to be in my prophecy
Woah oh oh oh
Woah oh oh oh
Fight the wave the time is fleeting
What I'd give to know the feeling
To be the one I believe in
What's real and what's the reason?
Time is ticking and now mine has come
Lay bare all that I've done
I'm on fire the pain's too real
So welcome to my inferno
It's hell on earth
You've been doomed since your birth
And I'm creeping around your corner
And I'm starting to get closer
In all ways, I am horror
Woah oh oh oh
Woah oh oh oh
Fight the wave the time is fleeting
What I'd give to know the feeling
To be the one I believe in
What's real and what's the reason?
Time is ticking and now mine has come
Lay bare all that I've done
I'm on fire the pain's too real
So welcome to my inferno`
    },
    {
      id: 'beast',
      title: 'Til I Come Down',
      cover: '/song9.webp',
      youtubeId: '_RLqAXxyVQg',
      spotifyLink: 'https://open.spotify.com/track/5zCpNXjqO0pq06SFwqBwJv?si=a00032626ae24d85',
      lyrics: `Take a step back, in passing,
I thought it was heaven
But now I can see the beauty was just a reflection
Of the kitchen light out my window
Oh, I thought it was a full moon
The deceptions getting cold

How can I believe you now
You build me up just to tear me down
And I believe your lies might kill me
Oh they might kill me

Until I come down
Back to the ground
Until I come down
You're wearing me out

Showed my hand early
I really thought it was a good one
But now I don't want to fold
But the flop wants me to run
Far away from here
Somewhere I can't hurt
And play a different hand
Because it couldn't get much worse

How can I believe you now
You build me up just to tear me down
And I believe your lies might kill me
They might kill me 

Until I come down
Back to the ground
Until I come down
You're wearing me out
`
    },
    {
      id: 'godcomplex',
      title: 'God Complex',
      cover: '/song10.webp',
      youtubeId: 'TjaWQ69iT0U',
      spotifyLink: 'https://open.spotify.com/track/7KIr2oyJw3TLnvokbcwgdg?si=a3cf25fd2fac46c0',
      lyrics: `I stood before thee broken in pieces
Rage and envy wherever it reaches
Archetypes of the newest hostels
Each line carved in values to model
Eroded by all the mental illness
Left with nothing but a tight fist
The ink stains the page like wine
Drunken self singing songs of the wise
Can you see the bodies thrashing?
My body's collapsing from the pressure
Can you see it's finally happening?
I'm gonna burst, burst from the pressure
Burst!
Burst!
Burst!
I stood before thee ghostly and hollow
A crowd of faces but mine is borrowed
Where's your youth and your borrowed time?
You know ecstacy's no friend of mine
Eroded by all the mental illness
Left with nothing but a tight fist
Ink stains the page like wine
Drunken self singing songs of the wise
Can you see the bodies thrashing?
My body's collapsing from the pressure
Can you see it's finally happening?
I'm gonna burst, burst from the pressure
Burst!
Burst!
Burst!
Uhh`
    },
    {
      id: 'air-raid',
      title: 'Air Raid',
      cover: '/song11.webp',
      youtubeId: 'kPtkZQhwLj0',
      spotifyLink: 'https://open.spotify.com/track/6zrr0PA7eQfirXAYKQR2qP?si=2c72b76b2435422c',
      lyrics: `Scream as I dig my flames 
Down upon your land
Bringing with me 
Terror and rage

Feel your pulse stop slowly
Cry for you, were only 
A civilian casualty

You have no worth and you will be gone soon
I'll keep my word and I'll sew your grief
And this I swear I will find you
And this I swear you will be, you will be

Beg for reasons, but I have none other than
To show how much pain
I can inflict on you (HAHAHAHAH)

So heed my warnings
I won't quit until you 
Have no strength to see the morning

You have no worth and you will be gone soon
I'll keep my word and I'll sew your grief
And this I swear I will find you
And this I swear you will be, you will be mine
`
    },
    {
      id: 'virginia',
      title: 'Virginia',
      cover: '/graphic5.jpeg',
      youtubeId: '7WIAIZYaSo0',
      spotifyLink: 'https://open.spotify.com/track/3w9lUzpN7624leB4x2wC24?si=b4cc4c245cfb414e',
      lyrics:`In a place we found ourselves before
Take your time 'cause the moment I reach the door
We're through
No romance, just some drinks and no more
Will I linger on? Would you fall in love with me?
Leave your records on, who're you singing of?
I knew it's a tease and a half
Nothing more than a preview
The puff and pass
You cough it up
The night will end
Before you've had enough
Hold me close, just don't hold me down
I watch you sleep
I watch you toss and turn
I get flashbacks make it hurt
But this happens time and time again
We never learn
Keep you to the right of me
What's left has gone and ditched me
Oh, common sense is second guessing all the things you've told me
So stop
Let's not turn this into something it's not
You've gotten away with a lot of loving
You've rotted away, left with a lot of nothing
What do you want from me?
What do you want from me?
The puff and pass
You cough it up
The night will end
Before you've had enough
Hold me close, just don't hold me down
I watch you sleep
I watch you toss and turn
I get flashbacks make it hurt
But this happens time and time again
We never learn`
    }
  ];

export const originalReleases = rawOriginalReleases.map((track, index) => ({
  ...track,
  spotifyUrl: track.spotifyLink, // alias: MusicRelease.jsx reads spotifyUrl
  releaseDate: ALBUM_WHERE_THE_ANGELS_BURN.releaseDate,
  releaseType: "album-track",
  album: ALBUM_WHERE_THE_ANGELS_BURN.title,
  trackNumber: index + 1, // file order = Spotify album order (checked 2026-12-10)
}));

  export const coverReleases = [
    { id: 'aceofspades', title: 'Ace of Spades', originalArtist: 'Motorhead'/*we did with matty but no footage i believe so taco*/},
    { id: 'allstar', title: 'All Star', originalArtist: 'Smash Mouth' , youtubeId: '0bbTDkS3O-0' /*shaun*/},
    { id: 'smallthings', title: 'All The Small Things', originalArtist: 'Blink-182', youtubeId: 'KPEuBXoTEE4' },
    { id: 'americanidiot', title: 'American Idiot', originalArtist: 'Green Day', youtubeId: 'Mgo6scG9sM' },
    { id: 'bemygirl', title: 'Are You Gonna Be My Girl', originalArtist: 'Jet', youtubeId: '8hqw0jY94uo' },
    { id: 'badrep', title: 'Bad Reputation', originalArtist: 'Joan Jett',/*shaun*/ },
    { id: 'basketcase', title: 'Basket Case', originalArtist: 'Green Day', youtubeId: 'Pk15vTlhkPs' },
    { id: 'beautifuldisaster', title: 'Beautiful Disaster', originalArtist: '311', youtubeId: 'QZIxEy1jUHY' },
    { id: 'before', title: 'Before He Cheats', originalArtist: 'Carrie Underwood', youtubeId: 'QZIxEy1jUHY' },
    { id: 'bigme', title: 'Big Me', originalArtist: 'Foo Fighters', /*find it*/ },
    { id: 'blackdiamond', title: 'Black Diamond', originalArtist: 'Kiss' , youtubeId:'nkDmPC-nYfs' /*matts grad party*/},
    { id: 'blitzkrieg bop', title: 'Blitzkrieg Bop', originalArtist: 'The Ramones' , youtubeId:'nkDmPC-nYfs' /*matts grad party*/},
    { id: 'breakingthelaw', title: 'Breaking The Law', originalArtist: 'Judas Priest' , youtubeId: 'B5c0STt1ZV4' /*swim, maybe more*/},
    { id: 'breed', title: 'Breed', originalArtist: 'Nirvana' , /*shaun*/ },
    { id: 'buddyholly', title: 'Buddy Holly', originalArtist: 'Weezer', youtubeId: 'M-v3wqvhD24' },
    { id: 'bullet', title: 'Bullet With Butterfly Wings', originalArtist: 'The Smashing Pumpkins', youtubeId: 'Df320cKgCsU'/*shaun*/ },
    { id: 'bulls', title: 'Bulls On Parade', originalArtist: 'Rage Against The Machine', youtubeId: '5b8jV-C1arM' },
    { id: 'chopsuey', title: 'Chop Suey', originalArtist: 'System of a Down', youtubeId: '6gbZ-vFuXWI'},
    { id: 'cigarette', title: 'Cigarette Daydreams', originalArtist: 'Cage the Elephant', /*dp find it*/ },
    { id: 'creep', title: 'Creep', originalArtist: 'Radiohead', youtubeId: 'Ylhc7a7FrCU' },
    { id: 'creepingdeath', title: 'Creeping Death', originalArtist: 'Metallica', /*shaun*/ },
    { id: 'cult', title: 'Cult of Personality', originalArtist: 'Living Colour', /*find it or shaun*/ },
    { id: 'cute', title: 'Cute Without The E', originalArtist: 'Taking Back Sunday', /*find it or shaun*/ },

    { id: 'dammit', title: 'Dammit', originalArtist: 'Blink-182',/*cats*/ },
    { id: 'dance', title: 'Dance Dance', originalArtist: 'Fall Out Boy',/*cats*/ },
    { id: 'dearmaria', title: 'Dear Maria, Count Me In', originalArtist: 'All Time Low' , /*punk flea, maybe more?*/},
    { id: 'dumpweed', title: 'Dumpweed', originalArtist: 'Blink-182',/*cats*/ },
    { id: 'entersandman', title: 'Enter Sandman', originalArtist: 'Metallica', youtubeId:'zSv_oMAxfHY' },
    { id: 'evenflow', title: 'Even Flow', originalArtist: 'Pearl Jam', /*recent  conch, cats*/ },
    { id: 'everlong', title: 'Everlong', originalArtist: 'Foo Fighters', youtubeId: 'n8ka9OXcMZo' },
    { id: 'everybodytalks', title: 'Everybody Talks', originalArtist: 'Neon Trees', youtubeId: 'qEHz4mskkPg' },
    { id: 'fatlip', title: 'Fat Lip', originalArtist: 'Sum 41', youtubeId: 'zFt7T11sSb0' },
    { id: 'fellinlove', title: 'Fell In Love With A Girl', originalArtist: 'The White Stripes', /*shaun*/ },
    { id: 'fightforyourright', title: 'Fight For Your Right', originalArtist: 'Beastie Boys',/*never did it*/ },
    { id: 'flagpole', title: 'Flagpole Sitta', originalArtist: 'Harvey Danger', youtubeId: 'yQ-BwZDXfj8' },
    { id: 'whombell', title: 'For Whom The Bell Tolls', originalArtist: 'Metallica', youtubeId: 'cmPlzl-RmFw' },
    { id: 'foundaway', title: 'Found A Way', originalArtist: 'Drake Bell', youtubeId: 'm8tes-6qFqY' /*shaun or find it*/ },
    { id: 'freebird', title: 'Free Bird', originalArtist: 'Lynyrd Skynyrd',/*conch*/ },
    { id: 'givesyouhell', title: 'Gives You Hell', originalArtist: 'The All-American Rejects',/*find it*/ },
    { id: 'godzilla', title: 'Godzilla', originalArtist: 'Blue Oyster Cult', youtubeId: 'mkjzIYSa4ns' /*shaun*/ },
    { id: 'gouge', title: 'Gouge Away', originalArtist: 'The Pixies', youtubeId: 'xNW-xdl7fzM' },

    { id: 'goodtimes', title: 'Good Times Bad Times', originalArtist: 'Led Zeppelin', youtubeId: 'iNLU98J5vQ8' },
    { id: 'delilah', title: 'Hey There Delilah', originalArtist: 'Plain White T’s',/*shaun or we never did it*/ },
    { id: 'heya', title: 'Hey Ya!', originalArtist: 'Outkast', /*shaun*/ },
    { id: 'higher', title: 'Higher', originalArtist: 'Creed', youtubeId: 'eK_dCN1XG60' },
    { id: 'hotforteacher', title: 'Hot For Teacher', originalArtist: 'Van Halen', /*find it*/ },
    { id: 'iwritesins', title: 'I Write Sins Not Tragedies', originalArtist: 'Panic! At The Disco', /*best is prob with shaun*/ },
    { id: 'immigrantsong', title: 'Immigrant Song', originalArtist: 'Led Zeppelin', /*shaun?*/ },
    { id: 'interstate', title: 'Interstate Love Song', originalArtist: 'Stone Temple Pilots', youtubeId: 'U18kQy_RYtY' },
    { id: 'intoodeep', title: 'In Too Deep', originalArtist: 'Sum 41', /*not yet*/ },
    { id: 'iris', title: 'Iris', originalArtist: 'The Goo Goo Dolls', /*i think no footage, from my bday*/ },
    { id: 'jessiesgirl', title: 'Jessie’s Girl', originalArtist: 'Rick Springfield', /*udress*/ },
    { id: 'jumper', title: 'Jumper', originalArtist: 'Third Eye Blind', youtubeId: 'Iv-HXz3yDbc'  /*shaun casa*/ },
    { id: 'justagirl', title: 'Just A Girl', originalArtist: 'No Doubt', /*shaun*/ },
    { id: 'kilbygirl', title: 'Kilby Girl', originalArtist: 'The Backseat Lovers', youtubeId: 'COYbzn778bA' },
    { id: 'killing', title: 'Killing In The Name', originalArtist: 'Rage Against The Machine', youtubeId: '89A3EOpEDBc' },
    { id: 'kiwi', title: 'Kiwi', originalArtist: 'Harry Styles', youtubeId: 'TeH0aucLAJc' },
    { id: 'lastnite', title: 'Last Nite', originalArtist: 'The Strokes', youtubeId: 'SNo_ryE3zI8' },
    { id: 'layitdown', title: 'Lay It Down', originalArtist: 'Ratt',/*shaun casa*/ },
    { id: 'lithium', title: 'Lithium', originalArtist: 'Nirvana',/*shaun*/ },
    { id: 'longview', title: 'Longview', originalArtist: 'Green Day', youtubeId: '6ibyAyEUBaI' },
    { id: 'looks', title: 'Looks That Kill', originalArtist: 'Motley Crue', /*not yet*/ },
    { id: 'maninthebox', title: 'Man In The Box', originalArtist: 'Alice In Chains',/*find it*/ },
    { id: 'masterofpuppets', title: 'Master of Puppets', originalArtist: 'Metallica',/*find it*/ },
    { id: 'mississippiqueen', title: 'Mississippi Queen', originalArtist: 'Mountain'/*shaun*/ },
    { id: 'monkeywrench', title: 'Monkey Wrench', originalArtist: 'Foo Fighters', /*shaun*/ },
    { id: 'monstermash', title: 'Monster Mash', originalArtist: 'Bobby Pickett', /*shaun*/ },
    { id: 'mrbrightside', title: 'Mr. Brightside', originalArtist: 'The Killers', youtubeId: 'n7u4uDErGx4' },
    { id: 'worstenemy', title: 'My Own Worst Enemy', originalArtist: 'Lit', youtubeId: 'x_n4Gw7kJFQ' },
    { id: 'nooneknows', title: 'No One Knows', originalArtist: 'Queens of The Stone Age', /*shaun dp i believe*/ },
    { id: 'ocean', title: 'Ocean Avenue', originalArtist: 'Yellowcard', youtubeId: 'H0Xzyqsf83I' },
    { id: 'onelastbreath', title: 'One Last Breath', originalArtist: 'Creed', youtubeId: 'H0Xzyqsf83I' },
    { id: 'paranoid', title: 'Paranoid', originalArtist: 'Black Sabbath', /*idk maybe*/ },
    { id: 'party', title: 'Party In The USA', originalArtist: 'Miley Cyrus', /*not yet*/ },
    { id: 'petsematary', title: 'Pet Sematary', originalArtist: 'Ramones', /*Shaun*/ },
    { id: 'phineas', title: 'Phineas and Ferb Theme', originalArtist: 'Bowling For Soup', youtubeId: 'mpwnXv748rM' /*shaun basement*/ },
    { id: 'plush', title: 'Plush', originalArtist: 'Stone Temple Pilots', youtubeId: 'kiir280QEVM' },
    { id: 'purplehaze', title: 'Purple Haze', originalArtist: 'Jimi Hendrix', /*shaun*/ },
    { id: 'rockandroll', title: 'Rock and Roll', originalArtist: 'Led Zeppelin', youtubeId: 'DIrAlowrF1c' },
    { id: 'roundandround', title: 'Round and Round', originalArtist: 'Ratt', youtubeId: 'HFp11wRtp9o'/*shaun taco*/ },
    { id: 'runnin', title: 'Runnin’ With the Devil', originalArtist: 'Van Halen', /*shaun*/ },
    { id: 'sabotage', title: 'Sabotage', originalArtist: 'Beastie Boys', youtubeId: 'HelIF_UKMIs' /*shaun, casa*/ },
    { id: 'santeria', title: 'Santeria', originalArtist: 'Sublime', youtubeId: 'f0ZEu2_xm7o' },
    { id: 'scream', title: 'Scream', originalArtist: 'The Misfits', /*shaun*/ },
    { id: 'scotty', title: 'Scotty Doesnt Know', originalArtist: 'Lustra', /*shaun*/ },
    { id: 'seekanddestroy', title: 'Seek and Destroy', originalArtist: 'Metallica', youtubeId: 'APMHIyVcxkI'/*Shaun*/ },
    { id: 'semicharmed', title: 'Semi-charmed Life', originalArtist: 'Third Eye Blind', youtubeId: 'k8Gk-i9AUcg' },
    { id: 'sevennation', title: 'Seven Nation Army', originalArtist: 'The White Stripes', /*shaun first show*/ },
    { id: 'sexonfire', title: 'Sex On Fire', originalArtist: 'Kings of Leon', youtubeId: 'yj5gV90AG2A' },
    { id: 'shelookssoperfect', title: 'She Looks So Perfect', originalArtist: '5 Seconds of Summer', /*not yet*/ },
    { id: 'shout', title: 'Shout At The Devil', originalArtist: 'Motley Crue', /*not yet*/},
    { id: 'simpleman', title: 'Simple Man', originalArtist: 'Lynyrd Skynyrd/Shinedown', youtubeId:'1fnftYyWPWM'},
    { id: 'sk8er', title: 'Sk8er Boi', originalArtist: 'Avril Lavigne', /*not yet*/},
    { id: 'smells', title: 'Smells Like Teen Spirit', originalArtist: 'Nirvana', /*shaun*/ },
    { id: 'song2', title: 'Song 2', originalArtist: 'Blur', youtubeId: 'yVc9NhSf9kc' /*shaun DP*/ },
    { id: 'squarehammer', title: 'Square Hammer', originalArtist: 'Ghost', /*outdoor, casa, DP, shaun*/ },
    { id: 'stacysmom', title: 'Stacy’s Mom', originalArtist: 'Fountains of Wayne', /*played with lex, or shaun*/ },
    { id: 'stairway', title: 'Stairway to Heaven', originalArtist: 'Led Zeppelin', /*shaun casa*/ },
    { id: 'stillintoyou', title: 'Still Into You', originalArtist: 'Paramore', youtubeId: 'A9bQJ8Vko38' /*shaun DP*/ },
    { id: 'sugar', title: 'Sugar', originalArtist: 'System of a Down', /*haven't played*/ },
    { id: 'sugarweregoin', title: 'Sugar, We’re Goin Down', originalArtist: 'Fall Out Boy', youtubeId: 'PwfU4dn9rCE' },
    { id: 'sundaymorning', title: 'Sunday Morning', originalArtist: 'Maroon 5', youtubeId: '31vzVVi7YRY' },
    { id: 'sunshine', title: 'Sunshine of Your Love', originalArtist: 'Cream', /*shaun DP*/ },
    { id: 'sweethome', title: 'Sweet Home Alabama', originalArtist: 'Lynyrd Skynyrd', youtubeId: 'HjuaFn2-CC4' },
    { id: 'teenagedirtbag', title: 'Teenage Dirtbag', originalArtist: 'Wheatus', youtubeId: 'NeiwHmvvFtQ' },
    { id: 'teenagers', title: 'Teenagers', originalArtist: 'My Chemical Romance' /* 7Pu7wMvz5Qk shaun DP*/ },
    { id: 'anthem', title: 'The Anthem', originalArtist: 'Good Charlotte', youtubeId: 'ryx56JTdsMQ' },
    { id: 'middle', title: 'The Middle', originalArtist: 'Jimmy Eat World', youtubeId: 'hNkd1IjLa1c' },
    { id: 'therockshow', title: 'The Rock Show', originalArtist: 'Blink-182', /*matty cats*/ },
    { id: 'thembones', title: 'Them Bones', originalArtist: 'Alice In Chains', youtubeId: '1cHorgqAJjA'/*shaun*/ },
    { id: 'thislove', title: 'This Love', originalArtist: 'Maroon 5', youtubeId: '1cHorgqAJjA'/*shaun*/ },
    { id: 'timeslikethese', title: 'Times Like These', originalArtist: 'Foo Fighters', /*shaun dp*/ },
    { id: 'vasoline', title: 'Vasoline', originalArtist: 'Stone Temple Pilots', /*don't have yet*/ },
    { id: 'walk', title: 'Walk', originalArtist: 'Pantera', youtubeId: '4QrozbzBDZw' },
    { id: 'warpigs', title: 'War Pigs', originalArtist: 'Black Sabbath', youtubeId:'f8tvhMr0QcA' },
    { id: 'wewillrockyou', title: 'We Will Rock You', originalArtist: 'Queen', /*shaun, dp*/ },
    { id: 'whereeagles', title: 'Where Eagles Dare', originalArtist: 'The Misfits', /*shaun, dp*/ },
    { id: 'paradise', title: 'Welcome To Paradise', originalArtist: 'Green Day', youtubeId: 'HbN3DfMpIJ0'/*shaun*/ },
    { id: 'roam', title: 'Wherever I May Roam', originalArtist: 'Metallica', youtubeId: '2dTcGwYVCgo' },
    { id: 'shookme', title: 'You Shook Me All Night Long', originalArtist: 'AC/DC', /*dp with matty i think*/ },
    { id: 'youbelong', title: 'You Belong With Me', originalArtist: 'Taylor Swift', youtubeId: 'OuelZUIjyQA'/*dp wisth shaun*/ },
    { id: 'yourlove', title: 'Your Love', originalArtist: 'The Outfield', youtubeId: 'VOR6bdlN8i4' },
    { id: 'lastsummer', title: 'You’re So Last Summer', originalArtist: 'Taking Back Sunday',  /*one of the DPS with shaun*/ },
    { id: 'zombie', title: 'Zombie', originalArtist: 'The Cranberries', youtubeId: '739nnEB2KyU' },
    { id: '505', title: '505', originalArtist: 'Arctic Monkeys', youtubeId: 'Mg03rdlsdI8' /*first show*/ }
  ];