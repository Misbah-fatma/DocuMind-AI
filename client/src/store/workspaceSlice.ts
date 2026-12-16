import { createSlice, type PayloadAction } from '@reduxjs/toolkit'

const STORAGE_KEY = 'documind.currentWorkspaceId'

const readStored = () => {
  try {
    return localStorage.getItem(STORAGE_KEY)
  } catch {
    return null
  }
}

interface WorkspaceState {
  currentWorkspaceId: string | null
}

const initialState: WorkspaceState = { currentWorkspaceId: readStored() }

const workspaceSlice = createSlice({
  name: 'workspace',
  initialState,
  reducers: {
    setCurrentWorkspace(state, action: PayloadAction<string | null>) {
      state.currentWorkspaceId = action.payload
      try {
        if (action.payload) localStorage.setItem(STORAGE_KEY, action.payload)
        else localStorage.removeItem(STORAGE_KEY)
      } catch {
        /* storage unavailable (private mode) */
      }
    },
  },
})

export const { setCurrentWorkspace } = workspaceSlice.actions
export default workspaceSlice.reducer
