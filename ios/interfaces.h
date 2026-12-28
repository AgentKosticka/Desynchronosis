// Minimal declarations for cross-compiling the arm64 device shell without Xcode.
typedef _Bool BOOL;
#define YES 1
#define NO 0
typedef struct { double x,y,w,h; } CGRect;
typedef struct { double latitude,longitude; } CLLocationCoordinate2D;
@protocol UIApplicationDelegate @end
@protocol WKScriptMessageHandlerWithReply @end
@protocol CLLocationManagerDelegate @end
@class NSString, NSData, NSURL, NSArray, NSError, NSURLResponse, UIViewController;
extern int UIApplicationMain(int,char **,NSString *,NSString *);
@interface NSObject
+ (instancetype)new;
+ (instancetype)alloc;
@end
@interface NSNumber:NSObject
@property(readonly) long longValue;
- (BOOL)boolValue;
@end
@interface NSArray:NSObject
- (id)objectAtIndexedSubscript:(unsigned long)i;
@property(readonly) id lastObject;
@end
@interface NSDictionary:NSObject
- (id)objectForKeyedSubscript:(id)key;
@end
@interface NSString:NSObject
+ (instancetype)stringWithFormat:(NSString *)format,...;
- (instancetype)initWithData:(NSData *)data encoding:(unsigned long)e;
- (NSData *)dataUsingEncoding:(unsigned long)e;
- (BOOL)isEqualToString:(NSString *)s;
- (BOOL)hasPrefix:(NSString *)s;
- (BOOL)hasSuffix:(NSString *)s;
- (BOOL)containsString:(NSString *)s;
- (NSString *)stringByAppendingPathComponent:(NSString *)s;
+ (instancetype)stringWithContentsOfFile:(NSString *)path encoding:(unsigned long)e error:(NSError **)error;
- (unsigned long)length;
- (NSArray *)componentsSeparatedByString:(NSString *)s;
@end
@interface NSURL:NSObject
+ (instancetype)URLWithString:(NSString *)url;
- (NSURL *)URLByAppendingPathComponent:(NSString *)path;
@property(readonly,getter=isFileURL) BOOL fileURL;
@end
@interface NSBundle:NSObject
+ (instancetype)mainBundle;
@property(readonly) NSURL *resourceURL;
@property(readonly) NSString *resourcePath;
@end
@interface NSURLRequest:NSObject
@property(readonly) NSURL *URL;
@end
@interface NSMutableURLRequest:NSURLRequest
+ (instancetype)requestWithURL:(NSURL *)url;
@property(copy) NSString *HTTPMethod;
@property(copy) NSData *HTTPBody;
@end
@interface NSURLSessionTask:NSObject
- (void)resume;
@end
@interface NSURLSession:NSObject
+ (instancetype)sharedSession;
- (NSURLSessionTask *)dataTaskWithRequest:(NSURLRequest *)r completionHandler:(void (^)(NSData *,NSURLResponse *,NSError *))h;
@end
@interface NSOperationQueue:NSObject
+ (instancetype)mainQueue;
- (void)addOperationWithBlock:(void (^)(void))block;
@end
@interface NSDate:NSObject
+ (instancetype)date;
@property(readonly) double timeIntervalSince1970;
@end
@interface NSJSONSerialization:NSObject
+ (id)JSONObjectWithData:(NSData *)d options:(unsigned long)o error:(NSError **)e;
@end
@interface UIResponder:NSObject @end
@interface UIApplication:UIResponder
+ (instancetype)sharedApplication;
@property(readonly) long applicationState;
@end
@interface UIScreen:NSObject
+ (instancetype)mainScreen;
@property(readonly) CGRect bounds;
@end
@interface UIView:UIResponder
- (instancetype)initWithFrame:(CGRect)frame;
@property(readonly) CGRect bounds;
@property unsigned long autoresizingMask;
- (void)addSubview:(UIView *)view;
@end
@interface UIWindow:UIView
@property(strong) UIViewController *rootViewController;
- (void)makeKeyAndVisible;
@end
@interface UIViewController:UIResponder
@property(readonly) UIView *view;
@end
@interface WKContentWorld:NSObject
+ (instancetype)pageWorld;
@end
@interface WKUserContentController:NSObject
- (void)addScriptMessageHandlerWithReply:(id)handler contentWorld:(WKContentWorld *)world name:(NSString *)name;
@end
@interface WKWebViewConfiguration:NSObject
@property(readonly) WKUserContentController *userContentController;
@end
@interface WKWebView:UIView
- (instancetype)initWithFrame:(CGRect)frame configuration:(WKWebViewConfiguration *)config;
- (id)loadFileURL:(NSURL *)file allowingReadAccessToURL:(NSURL *)dir;
- (void)evaluateJavaScript:(NSString *)js completionHandler:(void (^)(id,NSError *))h;
@end
@interface WKFrameInfo:NSObject
@property(readonly,getter=isMainFrame) BOOL mainFrame;
@property(readonly) NSURLRequest *request;
@end
@interface WKScriptMessage:NSObject
@property(readonly) WKFrameInfo *frameInfo;
@property(readonly) id body;
@end
@interface CLLocationManager:NSObject
@property(weak) id delegate;
@property double desiredAccuracy;
@property BOOL showsBackgroundLocationIndicator,allowsBackgroundLocationUpdates;
- (void)requestWhenInUseAuthorization;
- (void)startUpdatingLocation;
- (void)stopUpdatingLocation;
@end
@interface CLLocation:NSObject
@property(readonly) CLLocationCoordinate2D coordinate;
@property(readonly) double horizontalAccuracy;
@property(readonly) NSDate *timestamp;
@end
@interface CMPedometerData:NSObject
@property(readonly) NSNumber *numberOfSteps;
@end
@interface CMPedometer:NSObject
+ (BOOL)isStepCountingAvailable;
- (void)startPedometerUpdatesFromDate:(NSDate *)date withHandler:(void (^)(CMPedometerData *,NSError *))h;
- (void)stopPedometerUpdates;
@end
