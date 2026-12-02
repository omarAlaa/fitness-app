/* eslint-disable @typescript-eslint/no-require-imports */
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { usePreventRemove } from 'expo-router';
import { getWorkoutProgramsLayout, ProgramForm, WorkoutProgramsScreen } from '@/features/workouts/screens/workout-management-screens';
import { useWorkoutPrograms } from '@/features/workouts/workout-program-queries';

jest.mock('@/features/auth/auth-provider', () => ({ useAuth: () => ({ user: { id: 'user-1' } }) }));

jest.mock('@/features/workouts/use-workout-draft', () => { const React = require('react'); return { useWorkoutDraft: (_key: string, initial: unknown) => { const [value, setValue] = React.useState(initial); const valueRef = React.useRef(value); const updateValue = (nextValue: unknown) => { const resolvedValue = typeof nextValue === 'function' ? nextValue(valueRef.current) : nextValue; valueRef.current = resolvedValue; setValue(resolvedValue); }; return { value, setValue: updateValue, getValue: () => valueRef.current, ready: true, storageError: '', clear: jest.fn() }; } }; });

jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn() }), usePreventRemove: jest.fn() }));
jest.mock('@/features/workouts/workout-program-queries', () => ({ useWorkoutPrograms: jest.fn() }));
jest.mock('@/features/workouts/workout-session-queries', () => ({
  useActiveWorkoutSession: () => ({ data: null, isPending: false, isError: false, refetch: jest.fn() }),
}));
jest.mock('@/shared/theme/theme-provider', () => ({ useAppTheme: () => ({ colors: { background:'#fff',surface:'#fff',text:'#111',mutedText:'#666',border:'#ddd',primary:'#176B55',onPrimary:'#fff',danger:'#b00' }, spacing:{lg:24} }) }));
jest.mock('@/shared/ui/app-screen', () => { const React=require('react'); const {View}=require('react-native'); return { AppScreen: ({children}: {children: React.ReactNode}) => React.createElement(View,null,children) }; });
jest.mock('@/shared/ui/app-text', () => { const React=require('react'); const {Text}=require('react-native'); return { AppText: ({children}: {children: React.ReactNode}) => React.createElement(Text,null,children) }; });
jest.mock('@/shared/ui/app-button', () => { const React=require('react'); const {Pressable,Text}=require('react-native'); return { AppButton: ({label,onPress,disabled}: {label:string;onPress?:()=>void;disabled?:boolean}) => React.createElement(Pressable,{onPress,disabled,accessibilityRole:'button'},React.createElement(Text,null,label)) }; });
const mockedQuery=jest.mocked(useWorkoutPrograms);
const defaults={data:undefined,isPending:false,isError:false,refetch:jest.fn()};

describe('workout programs screen',()=>{
 it('shows loading state',async()=>{mockedQuery.mockReturnValue({...defaults,isPending:true} as never);await render(<WorkoutProgramsScreen/>);expect(screen.getByText('Loading programs')).toBeTruthy();});
 it('shows retryable error state',async()=>{mockedQuery.mockReturnValue({...defaults,isError:true} as never);await render(<WorkoutProgramsScreen/>);expect(screen.getByText('Could not load programs')).toBeTruthy();});
 it('shows the empty state',async()=>{mockedQuery.mockReturnValue({...defaults,data:[]} as never);await render(<WorkoutProgramsScreen/>);expect(screen.getByText('No programs yet')).toBeTruthy();});
 it('shows program details and nested day and exercise counts',async()=>{mockedQuery.mockReturnValue({...defaults,data:[{id:'program-1',name:'Strength',description:'Base plan',updated_at:'2026-01-01T00:00:00.000Z',workout_days:[{id:'day-1',workout_day_exercises:[{id:'one'},{id:'two'}]},{id:'day-2',workout_day_exercises:[]}]}]} as never);await render(<WorkoutProgramsScreen/>);expect(screen.getByText('Strength')).toBeTruthy();expect(screen.getByText(/2 days.*2 exercises/)).toBeTruthy();});
 it('chooses inline or stacked action layouts according to available width',()=>{expect(getWorkoutProgramsLayout(330,1)).toEqual({titleAndCreateInline:true,workoutActionsInline:true});expect(getWorkoutProgramsLayout(315,1)).toEqual({titleAndCreateInline:true,workoutActionsInline:false});expect(getWorkoutProgramsLayout(300,1)).toEqual({titleAndCreateInline:false,workoutActionsInline:false});});
 it('submits the entered program name',async()=>{const submit=jest.fn().mockResolvedValue({id:'program-1'});await render(<ProgramForm userId="user-1" draftKey="new" submitLabel="Create program" busy={false} onSubmit={submit}/>);await fireEvent.changeText(screen.getByLabelText('Program name'),'Strength plan');await fireEvent.press(screen.getByText('Create program'));await waitFor(()=>expect(submit).toHaveBeenCalledWith('Strength plan',''));});
 it('blocks leaving a dirty form and preserves its draft after a failed save',async()=>{const submit=jest.fn().mockRejectedValue(new Error('Network unavailable'));await render(<ProgramForm userId="user-1" draftKey="test" submitLabel="Save" busy={false} onSubmit={submit}/>);await fireEvent.changeText(screen.getByLabelText('Program name'),'Upper body');await waitFor(()=>expect(jest.mocked(usePreventRemove)).toHaveBeenLastCalledWith(true,expect.any(Function)));await fireEvent.press(screen.getByText('Save'));await waitFor(()=>expect(screen.getByText('Network unavailable')).toBeTruthy());expect(screen.getByDisplayValue('Upper body')).toBeTruthy();});
});
