import {Ticket10, TICKET10_FRAMES} from "./Ticket10";
import {NeckTilt} from "./NeckTilt";
import {HeadPole} from "./HeadPole";
import React from 'react';
import {Composition} from 'remotion';
import {Skeleton} from './Skeleton';
import {Profile} from './Profile';
import {Hairstyles, Brows, Eyes, Postures, Mouths, BodyTurn} from './Catalog';
import {BigHead, CloseUps, Emotions, HeadFive, HeadSheet, HeadZoom, HeadSweep, Faces, HeadCast, HeadTurn} from './HeadSheet';
import {Grips} from './Grips';
import {Control, CONTROL_FRAMES} from './Control';
import {LookDown, LOOK_DOWN_FRAMES} from './LookDown';
import {StepSheet, STEP_SHEET_FRAMES} from './StepSheet';
import {Stir, STIR_FRAMES} from './Stir';
import {WaveDrink, WAVE_DRINK_FRAMES} from './WaveDrink';
import {BlendSheet} from './BlendSheet';
import {BeatProof, BEAT_PROOF_FRAMES} from './BeatProof';
import {GroundProof, GROUND_PROOF_FRAMES} from './GroundProof';
import {FollowProof, FOLLOW_PROOF_FRAMES} from './FollowProof';
import {FollowBoth, FOLLOW_BOTH_FRAMES} from './FollowBoth';
import {WithProof, WITH_PROOF_FRAMES} from './WithProof';
import {ActProof, ACT_PROOF_FRAMES} from './ActProof';
import {TwoHandedProof, TWO_HANDED_PROOF_FRAMES} from './TwoHandedProof';
import {PickProof, PICK_PROOF_FRAMES} from './PickProof';
import {ReachProof, REACH_PROOF_FRAMES} from './ReachProof';
import {Check} from './Check';
import {BodySheet} from './BodySheet';
import {Cast} from './Cast';
import {BodyViews} from './BodyViews';
import {Sofa} from './Sofa';
import {Reel, REEL_FRAMES} from './Reel';
import {RunTest, RUN_TEST_FRAMES} from './RunTest';
import {FiveMore, FIVE_MORE_FRAMES, SmoothCompare} from './FiveMore';
import {Tea, TEA_FRAMES} from './Tea';
import {WalkTest, WALK_TEST_FRAMES} from './WalkTest';
import {Moves, MOVES_PAGES} from './Moves';
import {ViewsTest, VIEWS_TEST_FRAMES} from './ViewsTest';
import {WalkViews, WALK_VIEWS_FRAMES} from './WalkViews';
import {Trail, TRAIL_FRAMES} from './Trail';
import {GaitSide, GAIT_SIDE_FRAMES} from './GaitSide';
import {SeeRun, SEE_RUN_FRAMES} from './SeeRun';
import {Perspective, PERSPECTIVE_FRAMES} from './Perspective';
import {Chat, CHAT_FRAMES} from './Chat';

// One Composition per test scene. Each agent adds its own lines here.
export const Root: React.FC = () => (
  <>
    <Composition id="Skeleton" component={Skeleton} durationInFrames={30} fps={30} width={1920} height={1080} />
    <Composition id="BodySheet" component={BodySheet} durationInFrames={15} fps={30} width={1920} height={1080} />
    <Composition id="Grips" component={Grips} durationInFrames={1} fps={30} width={1920} height={1080} />
    <Composition id="Control" component={Control} durationInFrames={CONTROL_FRAMES} fps={30} width={1920} height={1080} />
    <Composition id="LookDown" component={LookDown} durationInFrames={LOOK_DOWN_FRAMES} fps={30} width={1920} height={1080} />
    <Composition id="StepSheet" component={StepSheet} durationInFrames={STEP_SHEET_FRAMES} fps={30} width={1920} height={1080} />
    <Composition id="Stir" component={Stir} durationInFrames={STIR_FRAMES} fps={30} width={1920} height={1080} />
    <Composition id="GroundProof" component={GroundProof} durationInFrames={GROUND_PROOF_FRAMES} fps={30} width={2400} height={1680} />
    <Composition id="FollowProof" component={FollowProof} durationInFrames={FOLLOW_PROOF_FRAMES} fps={30} width={2400} height={2200} />
    <Composition id="FollowBoth" component={FollowBoth} durationInFrames={FOLLOW_BOTH_FRAMES} fps={30} width={2400} height={3080} />
    <Composition id="WithProof" component={WithProof} durationInFrames={WITH_PROOF_FRAMES} fps={30} width={2000} height={2200} />
    <Composition id="ActProof" component={ActProof} durationInFrames={ACT_PROOF_FRAMES} fps={30} width={2400} height={1720} />
    <Composition id="TwoHandedProof" component={TwoHandedProof} durationInFrames={TWO_HANDED_PROOF_FRAMES} fps={30} width={2400} height={3080} />
    <Composition id="ReachProof" component={ReachProof} durationInFrames={REACH_PROOF_FRAMES} fps={30} width={3000} height={2240} />
    <Composition id="PickProof" component={PickProof} durationInFrames={PICK_PROOF_FRAMES} fps={30} width={2400} height={1320} />
    <Composition id="BeatProof" component={BeatProof} durationInFrames={BEAT_PROOF_FRAMES} fps={30} width={2400} height={1760} />
    <Composition id="BlendSheet" component={BlendSheet} durationInFrames={1} fps={30} width={2400} height={2640} />
    <Composition id="WaveDrink" component={WaveDrink} durationInFrames={WAVE_DRINK_FRAMES} fps={30} width={2400} height={1760} />
    <Composition id="Check" component={Check} durationInFrames={1} fps={30} width={1920} height={1080} defaultProps={{scene: 'stir'}} />
    <Composition id="Cast" component={Cast} durationInFrames={8} fps={30} width={1920} height={1080} />
    <Composition id="BodyViews" component={BodyViews} durationInFrames={8} fps={30} width={2400} height={2400} />
    <Composition id="HeadSheet" component={HeadSheet} durationInFrames={1} fps={30} width={2400} height={1500} />
    <Composition id="HeadSweep" component={HeadSweep} durationInFrames={1} fps={30} width={2400} height={420} />
    <Composition id="HeadZoom" component={HeadZoom} durationInFrames={12} fps={30} width={1200} height={1200} />
    <Composition id="Faces" component={Faces} durationInFrames={1} fps={30} width={2400} height={1500} />
    <Composition id="BigHead" component={BigHead} durationInFrames={1} fps={30} width={1200} height={1200} />
    <Composition id="Emotions" component={Emotions} durationInFrames={1} fps={30} width={2400} height={1860} />
    <Composition id="CloseUps" component={CloseUps} durationInFrames={1} fps={30} width={2500} height={760} />
    <Composition id="HeadFive" component={HeadFive} durationInFrames={1} fps={30} width={2400} height={700} />
    <Composition id="Hairstyles" component={Hairstyles} durationInFrames={1} fps={30} width={2400} height={900} />
    <Composition id="Brows" component={Brows} durationInFrames={1} fps={30} width={2400} height={600} />
    <Composition id="Eyes" component={Eyes} durationInFrames={1} fps={30} width={2400} height={600} />
    <Composition id="Mouths" component={Mouths} durationInFrames={1} fps={30} width={2400} height={900} />
    <Composition id="BodyTurn" component={BodyTurn} durationInFrames={1} fps={30} width={2400} height={1720} />
    <Composition id="Postures" component={Postures} durationInFrames={1} fps={30} width={2400} height={1720} />
    <Composition id="Profile" component={Profile} durationInFrames={1} fps={30} width={2400} height={1800} />
    <Composition id="HeadTurn" component={HeadTurn} durationInFrames={1} fps={30} width={2400} height={2000} />
    <Composition id="HeadCast" component={HeadCast} durationInFrames={2} fps={30} width={2400} height={900} />
    <Composition id="HeadSheetMira" component={HeadSheet} defaultProps={{who: 'mira'}} durationInFrames={1} fps={30} width={2400} height={1500} />
    <Composition id="HeadSheetLeela" component={HeadSheet} defaultProps={{who: 'leela'}} durationInFrames={1} fps={30} width={2400} height={1500} />
    <Composition id="HeadZoomMira" component={HeadZoom} defaultProps={{who: 'mira'}} durationInFrames={12} fps={30} width={1200} height={1200} />
    <Composition id="HeadZoomLeela" component={HeadZoom} defaultProps={{who: 'leela'}} durationInFrames={12} fps={30} width={1200} height={1200} />
    <Composition id="HeadSweepMira" component={HeadSweep} defaultProps={{who: 'mira'}} durationInFrames={1} fps={30} width={2400} height={420} />
    <Composition id="HeadSweepLeela" component={HeadSweep} defaultProps={{who: 'leela'}} durationInFrames={1} fps={30} width={2400} height={420} />
    <Composition id="Sofa" component={Sofa} durationInFrames={300} fps={30} width={1920} height={1080} />
    <Composition id="Reel" component={Reel} durationInFrames={REEL_FRAMES} fps={30} width={1920} height={1080} />
    <Composition id="RunTest" component={RunTest} durationInFrames={RUN_TEST_FRAMES} fps={30} width={1920} height={1080} />
    <Composition id="WalkTest" component={WalkTest} durationInFrames={WALK_TEST_FRAMES} fps={30} width={1920} height={1080} />
    <Composition id="FiveMore" component={FiveMore} durationInFrames={FIVE_MORE_FRAMES} fps={30} width={1920} height={1080} />
    <Composition id="SmoothCompare" component={SmoothCompare} durationInFrames={FIVE_MORE_FRAMES} fps={30} width={1920} height={1080} />
    <Composition id="Tea" component={Tea} durationInFrames={TEA_FRAMES} fps={30} width={1920} height={1080} />
    <Composition id="WalkViews" component={WalkViews} durationInFrames={WALK_VIEWS_FRAMES} fps={30} width={1920} height={1080} />
    <Composition id="ViewsTest" component={ViewsTest} durationInFrames={VIEWS_TEST_FRAMES} fps={30} width={1920} height={1080} />
    <Composition id="Trail" component={Trail} durationInFrames={TRAIL_FRAMES} fps={30} width={1920} height={1080} />
    <Composition id="GaitSide" component={GaitSide} durationInFrames={GAIT_SIDE_FRAMES} fps={30} width={960} height={1080} />
    <Composition id="SeeRun" component={SeeRun} durationInFrames={SEE_RUN_FRAMES} fps={30} width={1920} height={1080} />
    <Composition id="Chat" component={Chat} durationInFrames={CHAT_FRAMES} fps={30} width={1920} height={1080} />
    <Composition id="Perspective" component={Perspective} durationInFrames={PERSPECTIVE_FRAMES} fps={30} width={1920} height={1080} />
    <Composition id="HeadPole" component={HeadPole} durationInFrames={1} fps={30} width={4050} height={810} />
    <Composition id="NeckTilt" component={NeckTilt} durationInFrames={1} fps={30} width={2160} height={2430} />
    <Composition id="Ticket10" component={Ticket10} durationInFrames={TICKET10_FRAMES} fps={30} width={1920} height={1080} />
    <Composition id="Moves" component={Moves} durationInFrames={MOVES_PAGES} fps={30} width={1920} height={1080} />
  </>
);
