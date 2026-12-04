/**
 * Globals that WalletConnect expects and Hermes / React Native do not fully
 * provide. Import this file before anything else (see index.ts).
 */
import 'react-native-get-random-values';
import 'react-native-url-polyfill/auto';
import 'fast-text-encoding';

import NetInfo from '@react-native-community/netinfo';
import { Buffer } from 'buffer';
import * as Application from 'expo-application';
import { Platform } from 'react-native';

const globals = globalThis as Record<string, unknown>;

globals.Buffer ??= Buffer;

// WalletConnect reads these to identify the app and to watch connectivity.
globals.Platform ??= Platform;
globals.NetInfo ??= NetInfo;
globals.Application ??= Application;
