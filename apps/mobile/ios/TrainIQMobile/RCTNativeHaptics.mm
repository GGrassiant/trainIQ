#import <React-RCTAppDelegate/RCTDefaultReactNativeFactoryDelegate.h>
#import <ReactCodegen/TrainIQHapticsSpec/TrainIQHapticsSpec.h>
#import "TrainIQMobile-Swift.h"

@interface RCTNativeHaptics : NSObject <NativeHapticsSpec>
@end

@implementation RCTNativeHaptics {
  NativeHaptics *_haptics;
}

+ (NSString *)moduleName
{
  return @"NativeHaptics";
}

+ (BOOL)requiresMainQueueSetup
{
  return NO;
}

- (instancetype)init
{
  if ((self = [super init])) {
    _haptics = [NativeHaptics new];
  }
  return self;
}

- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:
    (const facebook::react::ObjCTurboModule::InitParams &)params
{
  return std::make_shared<facebook::react::NativeHapticsSpecJSI>(params);
}

- (void)notifySuccess
{
  [_haptics notifySuccess];
}

@end
