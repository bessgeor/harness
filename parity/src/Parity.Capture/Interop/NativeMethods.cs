using System.Runtime.InteropServices;
using System.Text;
using Microsoft.Win32.SafeHandles;

namespace Parity.Capture.Interop;

/// <summary>Win32, DWM, MSAA and DPI entry points used to drive and capture the app.</summary>
internal static class NativeMethods
{
    public const int SwMaximize = 3;
    public const uint PwRenderFullContent = 2;
    public const int DwmwaExtendedFrameBounds = 9;
    public const uint ObjidClient = 0xFFFFFFFC;
    public const int StateSystemSelected = 2;
    public const int TcmGetItemCount = 0x1304;
    public const int TcmGetCurSel = 0x130B;
    public const int WmNcActivate = 0x0086;
    public const int ProcessPerMonitorDpiAware = 2;
    public const int EAccessDenied = unchecked((int)0x80070005);

    public static readonly Guid IAccessibleGuid = new("618736E0-3C3D-11CF-810C-00AA00389B71");

    public delegate bool EnumWindowsProc(IntPtr handle, IntPtr lParam);

    [DllImport("user32.dll")]
    [return: MarshalAs(UnmanagedType.Bool)]
    public static extern bool EnumWindows(EnumWindowsProc callback, IntPtr lParam);

    [DllImport("user32.dll")]
    [return: MarshalAs(UnmanagedType.Bool)]
    public static extern bool EnumChildWindows(IntPtr parent, EnumWindowsProc callback, IntPtr lParam);

    [DllImport("user32.dll")]
    [return: MarshalAs(UnmanagedType.Bool)]
    public static extern bool IsWindow(IntPtr handle);

    [DllImport("user32.dll")]
    [return: MarshalAs(UnmanagedType.Bool)]
    public static extern bool IsWindowVisible(IntPtr handle);

    [DllImport("user32.dll")]
    public static extern uint GetWindowThreadProcessId(IntPtr handle, out int processId);

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    public static extern int GetClassName(IntPtr handle, StringBuilder text, int maxCount);

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    public static extern int GetWindowText(IntPtr handle, StringBuilder text, int maxCount);

    [DllImport("user32.dll")]
    [return: MarshalAs(UnmanagedType.Bool)]
    public static extern bool GetWindowRect(IntPtr handle, out Rect rect);

    [DllImport("user32.dll")]
    [return: MarshalAs(UnmanagedType.Bool)]
    public static extern bool SetForegroundWindow(IntPtr handle);

    [DllImport("user32.dll")]
    [return: MarshalAs(UnmanagedType.Bool)]
    public static extern bool BringWindowToTop(IntPtr handle);

    [DllImport("user32.dll")]
    public static extern IntPtr GetForegroundWindow();

    [DllImport("user32.dll")]
    public static extern IntPtr SetFocus(IntPtr handle);

    public const byte VkMenu = 0x12;
    public const uint KeyEventKeyUp = 0x0002;

    [DllImport("user32.dll")]
    public static extern void keybd_event(byte virtualKey, byte scanCode, uint flags, UIntPtr extraInfo);

    [DllImport("user32.dll")]
    [return: MarshalAs(UnmanagedType.Bool)]
    public static extern bool AttachThreadInput(uint sourceThreadId, uint targetThreadId, [MarshalAs(UnmanagedType.Bool)] bool attach);

    [DllImport("kernel32.dll")]
    public static extern uint GetCurrentThreadId();

    [DllImport("user32.dll")]
    [return: MarshalAs(UnmanagedType.Bool)]
    public static extern bool ShowWindow(IntPtr handle, int command);

    [DllImport("user32.dll")]
    public static extern IntPtr SendMessage(IntPtr handle, int message, IntPtr wParam, IntPtr lParam);

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    public static extern IntPtr SendMessage(IntPtr handle, int message, IntPtr wParam, string text);

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    public static extern IntPtr SendMessage(IntPtr handle, int message, IntPtr wParam, StringBuilder text);

    [DllImport("user32.dll")]
    [return: MarshalAs(UnmanagedType.Bool)]
    public static extern bool IsChild(IntPtr parent, IntPtr window);

    [DllImport("user32.dll", EntryPoint = "GetWindowLongW")]
    public static extern int GetWindowLong(IntPtr handle, int index);

    public const int GwlStyle = -16;
    public const int EsReadOnly = 0x0800;
    public const int WmGetText = 0x000D;
    public const int WmGetTextLength = 0x000E;
    public const int TvmGetItemRect = 0x1104, TvmGetNextItem = 0x110A, TvmHitTest = 0x1111, TvgnCaret = 9;
    public const int TvmGetCount = 0x1105, TvmGetItemState = 0x1127;

    /// <summary>The bits of a tree node's state that name its state image, which is its check box in a tree with those.</summary>
    public const int TvisStateImageMask = 0xF000;

    public const int LbGetCurSel = 0x0188, LvmGetNextItem = 0x100C, LvniSelected = 0x0002;
    public const int EmSetSel = 0x00B1;
    public const int EmReplaceSel = 0x00C2;

    public const uint GwOwner = 4;
    public const uint GwChild = 5;
    public const int WmNull = 0x0000;
    public const uint SmtoNormal = 0x0000;
    public const int WmClose = 0x0010;

    [DllImport("user32.dll")]
    [return: MarshalAs(UnmanagedType.Bool)]
    public static extern bool PostMessage(IntPtr handle, int message, IntPtr wParam, IntPtr lParam);

    public const ushort VkTab = 0x09;
    public const ushort VkEscape = 0x1B;
    public const ushort VkControl = 0x11;
    public const ushort VkS = 0x53;
    public const ushort VkApps = 0x5D;
    public const ushort VkShift = 0x10;
    public const ushort VkSpace = 0x20;
    public const ushort VkUp = 0x26;
    public const ushort VkDown = 0x28;
    public const ushort VkDelete = 0x2E;
    public const ushort VkLeftWindows = 0x5B;
    public const ushort VkRightWindows = 0x5C;
    public const uint InputKeyboard = 1;

    /// <summary>Marks a key of the extended keyboard, as the arrows and Delete beside the letters are.</summary>
    public const uint KeyEventExtendedKey = 0x0001;

    [DllImport("user32.dll")]
    [return: MarshalAs(UnmanagedType.Bool)]
    public static extern bool IsWindowEnabled(IntPtr handle);

    public const int WmCommand = 0x0111;
    public const int BmGetCheck = 0x00F0;
    public const int BstChecked = 1;
    public const int BnClicked = 0;

    [DllImport("user32.dll")]
    public static extern int GetDlgCtrlID(IntPtr handle);

    [DllImport("user32.dll")]
    public static extern IntPtr GetParent(IntPtr handle);

    [DllImport("user32.dll")]
    public static extern IntPtr GetWindow(IntPtr handle, uint command);

    [DllImport("user32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    public static extern int RegisterWindowMessage(string name);

    [DllImport("user32.dll", SetLastError = true)]
    public static extern IntPtr SendMessageTimeout(
        IntPtr handle, int message, IntPtr wParam, IntPtr lParam, uint flags, uint timeoutMilliseconds, out IntPtr result);


    [DllImport("user32.dll", SetLastError = true)]
    public static extern uint SendInput(uint count, Input[] inputs, int size);

    /// <summary>An <c>INPUT</c> holding a keyboard event; the union is padded to the size of its mouse member.</summary>
    [StructLayout(LayoutKind.Sequential)]
    public struct Input
    {
        public uint Type;
        public KeyboardInput Keyboard;
        public ulong Padding;
    }

    [StructLayout(LayoutKind.Sequential)]
    public struct KeyboardInput
    {
        public ushort VirtualKey;
        public ushort ScanCode;
        public uint Flags;
        public uint Time;
        public UIntPtr ExtraInfo;
    }

    public const uint InputMouse = 0;
    public const uint MouseEventLeftDown = 0x0002;
    public const uint MouseEventLeftUp = 0x0004;
    public const uint MouseEventRightDown = 0x0008;
    public const uint MouseEventRightUp = 0x0010;

    /// <summary>Not zero when the user has swapped the buttons, so that the right one is the primary one.</summary>
    public const int SmSwapButton = 23;

    [DllImport("user32.dll", EntryPoint = "SendInput", SetLastError = true)]
    public static extern uint SendPointerInput(uint count, PointerInput[] inputs, int size);

    /// <summary>An <c>INPUT</c> holding a mouse event, the largest member of the union, so of the size of <see cref="Input"/>.</summary>
    [StructLayout(LayoutKind.Sequential)]
    public struct PointerInput
    {
        public uint Type;
        public MouseInput Mouse;
    }

    [StructLayout(LayoutKind.Sequential)]
    public struct MouseInput
    {
        public int X;
        public int Y;
        public uint Data;
        public uint Flags;
        public uint Time;
        public UIntPtr ExtraInfo;
    }

    [DllImport("user32.dll")]
    public static extern int GetSystemMetrics(int index);

    [DllImport("user32.dll")]
    public static extern uint GetDoubleClickTime();

    [DllImport("user32.dll")]
    public static extern short GetAsyncKeyState(int virtualKey);

    public const int TvmEnsureVisible = 0x1114, TvmGetItem = 0x113E, TvgnRoot = 0, TvgnNext = 1, TvgnChild = 4;
    public const uint TvifText = 0x0001, TvifHandle = 0x0010;
    public const int LbGetText = 0x0189, LbGetTextLength = 0x018A, LbGetCount = 0x018B;
    public const int LbSetTopIndex = 0x0197, LbGetItemRect = 0x0198, LbItemFromPoint = 0x01A9;
    public const int LvmGetItemRect = 0x100E, LvmHitTest = 0x1012, LvmEnsureVisible = 0x1013, LvmGetStringWidth = 0x1057;
    public const int LvirLabel = 2;

    /// <summary>For the list box messages, whose rectangle Windows itself carries between processes.</summary>
    [DllImport("user32.dll", EntryPoint = "SendMessageW")]
    public static extern IntPtr SendMessageRect(IntPtr handle, int message, IntPtr wParam, ref Rect rect);

    [DllImport("user32.dll")]
    [return: MarshalAs(UnmanagedType.Bool)]
    public static extern bool PrintWindow(IntPtr handle, IntPtr hdc, uint flags);

    [DllImport("dwmapi.dll")]
    public static extern int DwmGetWindowAttribute(IntPtr handle, int attribute, out Rect value, int size);

    [DllImport("oleacc.dll")]
    public static extern int AccessibleObjectFromWindow(
        IntPtr handle,
        uint objectId,
        ref Guid interfaceId,
        [MarshalAs(UnmanagedType.Interface)] out object accessible);

    [DllImport("shcore.dll")]
    public static extern int SetProcessDpiAwareness(int value);

    [DllImport("user32.dll")]
    public static extern IntPtr GetWindowDpiAwarenessContext(IntPtr handle);

    [DllImport("user32.dll")]
    public static extern IntPtr SetThreadDpiAwarenessContext(IntPtr context);

    [DllImport("user32.dll")]
    public static extern IntPtr GetThreadDpiAwarenessContext();

    [DllImport("user32.dll")]
    public static extern uint GetDpiForSystem();

    [DllImport("user32.dll")]
    public static extern IntPtr MonitorFromPoint(PointStruct point, uint flags);

    [DllImport("shcore.dll")]
    public static extern int GetDpiForMonitor(IntPtr monitor, int type, out uint dpiX, out uint dpiY);

    [DllImport("user32.dll")]
    public static extern int GetSystemMetricsForDpi(int index, uint dpi);

    [DllImport("user32.dll")]
    [return: MarshalAs(UnmanagedType.Bool)]
    public static extern bool SetCursorPos(int x, int y);

    [DllImport("user32.dll")]
    [return: MarshalAs(UnmanagedType.Bool)]
    public static extern bool GetCursorPos(out PointStruct point);

    [DllImport("user32.dll")]
    public static extern IntPtr WindowFromPoint(PointStruct point);

    /// <summary>A point on the screen in the window's own pixels, whatever the caller's are.</summary>
    [DllImport("user32.dll")]
    [return: MarshalAs(UnmanagedType.Bool)]
    public static extern bool PhysicalToLogicalPointForPerMonitorDPI(IntPtr window, ref PointStruct point);

    /// <summary>0 for a context in logical pixels, 1 for the system's, 2 for the screen's.</summary>
    [DllImport("user32.dll")]
    public static extern int GetAwarenessFromDpiAwarenessContext(IntPtr context);

    /// <summary>What <see cref="GetWindowRgn"/> returns for a window without a region.</summary>
    public const int RegionError = 0;

    [DllImport("user32.dll")]
    public static extern int GetWindowRgn(IntPtr handle, IntPtr region);

    [DllImport("gdi32.dll")]
    public static extern IntPtr CreateRectRgn(int left, int top, int right, int bottom);

    [DllImport("gdi32.dll")]
    [return: MarshalAs(UnmanagedType.Bool)]
    public static extern bool DeleteObject(IntPtr handle);

    [DllImport("user32.dll")]
    [return: MarshalAs(UnmanagedType.Bool)]
    public static extern bool IsHungAppWindow(IntPtr handle);

    [DllImport("user32.dll")]
    [return: MarshalAs(UnmanagedType.Bool)]
    public static extern bool GetClientRect(IntPtr handle, out Rect rect);

    [DllImport("user32.dll")]
    [return: MarshalAs(UnmanagedType.Bool)]
    public static extern bool ClientToScreen(IntPtr handle, ref PointStruct point);

    [DllImport("user32.dll")]
    [return: MarshalAs(UnmanagedType.Bool)]
    public static extern bool GetGUIThreadInfo(uint threadId, ref GuiThreadInfo info);

    [StructLayout(LayoutKind.Sequential)]
    public struct GuiThreadInfo
    {
        public int Size;
        public uint Flags;
        public IntPtr Active;
        public IntPtr Focus;
        public IntPtr Capture;
        public IntPtr MenuOwner;
        public IntPtr MoveSize;
        public IntPtr Caret;
        public Rect CaretBounds;
    }

    public const int WmUpdateUiState = 0x0128;
    public const int WmQueryUiState = 0x0129;
    public const int DtmGetSystemTime = 0x1001;
    public const int DtmSetSystemTime = 0x1002;
    public const int LvmGetItemCount = 0x1004;
    public const int LvmGetHeader = 0x101F;
    public const int LvmGetTopIndex = 0x1027;
    public const int LvmGetCountPerPage = 0x1028;
    public const int LvmGetItemText = 0x1073;
    public const int LvmSetItemText = 0x1074;
    public const int HdmGetItemCount = 0x1200;
    public const uint RdwInvalidate = 0x0001;
    public const uint RdwErase = 0x0004;
    public const uint RdwAllChildren = 0x0080;
    public const uint RdwUpdateNow = 0x0100;

    [DllImport("user32.dll")]
    [return: MarshalAs(UnmanagedType.Bool)]
    public static extern bool RedrawWindow(IntPtr handle, IntPtr rectangle, IntPtr region, uint flags);

    /// <summary><c>PROCESS_VM_OPERATION | PROCESS_VM_READ | PROCESS_VM_WRITE</c>.</summary>
    public const uint ProcessVmAccess = 0x0038;
    public const uint MemCommitReserve = 0x3000;
    public const uint MemRelease = 0x8000;
    public const uint PageReadWrite = 0x04;

    [DllImport("kernel32.dll", SetLastError = true)]
    public static extern SafeProcessHandle OpenProcess(uint access, [MarshalAs(UnmanagedType.Bool)] bool inherit, int processId);

    [DllImport("kernel32.dll", SetLastError = true)]
    public static extern IntPtr VirtualAllocEx(SafeProcessHandle process, IntPtr address, nint size, uint type, uint protection);

    [DllImport("kernel32.dll", SetLastError = true)]
    [return: MarshalAs(UnmanagedType.Bool)]
    public static extern bool VirtualFreeEx(SafeProcessHandle process, IntPtr address, nint size, uint type);

    [DllImport("kernel32.dll", SetLastError = true)]
    [return: MarshalAs(UnmanagedType.Bool)]
    public static extern bool ReadProcessMemory(SafeProcessHandle process, IntPtr address, [Out] byte[] value, nint size, out nint read);

    [DllImport("kernel32.dll", SetLastError = true)]
    [return: MarshalAs(UnmanagedType.Bool)]
    public static extern bool WriteProcessMemory(SafeProcessHandle process, IntPtr address, byte[] value, nint size, out nint written);

    /// <summary>Whether <paramref name="process"/> is a 32-bit process on 64-bit Windows; needs <see cref="ProcessQueryLimited"/>.</summary>
    [DllImport("kernel32.dll", SetLastError = true)]
    [return: MarshalAs(UnmanagedType.Bool)]
    public static extern bool IsWow64Process(SafeProcessHandle process, [MarshalAs(UnmanagedType.Bool)] out bool is32Bit);

    public const uint ProcessQueryLimited = 0x1000;

    [StructLayout(LayoutKind.Sequential)]
    public struct SystemTime
    {
        public ushort Year;
        public ushort Month;
        public ushort DayOfWeek;
        public ushort Day;
        public ushort Hour;
        public ushort Minute;
        public ushort Second;
        public ushort Milliseconds;

        public static SystemTime From(DateTime value) => new()
        {
            Year = (ushort)value.Year,
            Month = (ushort)value.Month,
            DayOfWeek = (ushort)value.DayOfWeek,
            Day = (ushort)value.Day,
            Hour = (ushort)value.Hour,
            Minute = (ushort)value.Minute,
            Second = (ushort)value.Second,
            Milliseconds = (ushort)value.Millisecond,
        };

        public readonly DateTime ToDateTime() => new(Year, Month, Day, Hour, Minute, Second, Milliseconds, DateTimeKind.Unspecified);
    }

    [StructLayout(LayoutKind.Sequential)]
    public struct PointStruct
    {
        public int X;
        public int Y;
    }

    [StructLayout(LayoutKind.Sequential)]
    public struct Rect
    {
        public int Left;
        public int Top;
        public int Right;
        public int Bottom;
    }
}
