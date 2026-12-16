import { createSlice, type PayloadAction } from '@reduxjs/toolkit'

interface UiState {
  mobileSidebarOpen: boolean
}

const initialState: UiState = { mobileSidebarOpen: false }

const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    setMobileSidebarOpen(state, action: PayloadAction<boolean>) {
      state.mobileSidebarOpen = action.payload
    },
  },
})

export const { setMobileSidebarOpen } = uiSlice.actions
export default uiSlice.reducer
