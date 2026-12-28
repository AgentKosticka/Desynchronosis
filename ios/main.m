#ifdef __APPLE_SDK__
#import <UIKit/UIKit.h>
#import <WebKit/WebKit.h>
#import <CoreLocation/CoreLocation.h>
#import <CoreMotion/CoreMotion.h>
#else
#import "interfaces.h"
#endif

@interface Game : UIResponder <UIApplicationDelegate, WKScriptMessageHandlerWithReply, CLLocationManagerDelegate>
@property(nonatomic,strong) UIWindow *window;
@end

static void post(NSString *body, void (^done)(id,NSString *)) {
    NSURL *url = [NSURL URLWithString:@"https://switchyard-transit-7df2.bosejyolak.workers.dev/"];
    NSMutableURLRequest *req = [NSMutableURLRequest requestWithURL:url];
    req.HTTPMethod = @"POST";
    req.HTTPBody = [body dataUsingEncoding:4];
    [[[NSURLSession sharedSession] dataTaskWithRequest:req completionHandler:^(NSData *data, NSURLResponse *response, NSError *error) {
        NSString *result = data ? [[NSString alloc] initWithData:data encoding:4] : 0;
        [[NSOperationQueue mainQueue] addOperationWithBlock:^{
            done(result, result ? 0 : @"Connection failed");
        }];
    }] resume];
}

@implementation Game {
    WKWebView *web;
    CLLocationManager *gps;
    CMPedometer *steps;
    NSArray *watch;
    double checked, sent;
    long generation;
}
- (BOOL)application:(UIApplication *)app didFinishLaunchingWithOptions:(NSDictionary *)options {
    self.window = [[UIWindow alloc] initWithFrame:[UIScreen mainScreen].bounds];
    UIViewController *root = [UIViewController new];
    self.window.rootViewController = root;
    WKWebViewConfiguration *config = [WKWebViewConfiguration new];
    [config.userContentController addScriptMessageHandlerWithReply:self contentWorld:[WKContentWorld pageWorld] name:@"phone"];
    web = [[WKWebView alloc] initWithFrame:root.view.bounds configuration:config];
    web.autoresizingMask = 18;
    [root.view addSubview:web];
    [self.window makeKeyAndVisible];
    gps = [CLLocationManager new];
    gps.delegate = self;
    gps.desiredAccuracy = -1;
    gps.showsBackgroundLocationIndicator = YES;
    NSURL *dir = [[[NSBundle mainBundle] resourceURL] URLByAppendingPathComponent:@"www"];
    [web loadFileURL:[dir URLByAppendingPathComponent:@"index.html"] allowingReadAccessToURL:dir];
    return YES;
}
- (void)count:(BOOL)on {
    [steps stopPedometerUpdates];
    steps = 0;
    long token = ++generation;
    if (!on) return;
    if (![CMPedometer isStepCountingAvailable]) {
        [web evaluateJavaScript:@"stepStatus(false)" completionHandler:0];
        return;
    }
    steps = [CMPedometer new];
    __block long last = 0;
    [steps startPedometerUpdatesFromDate:[NSDate date] withHandler:^(CMPedometerData *data, NSError *error) {
        [[NSOperationQueue mainQueue] addOperationWithBlock:^{
            if (token != self->generation) return;
            long total = data.numberOfSteps.longValue;
            NSString *js = error ? @"stepStatus(false)" : [NSString stringWithFormat:@"stepStatus(true);for(let i=0;i<%ld;i++)stepTaken()",total-last];
            last = total;
            [self->web evaluateJavaScript:js completionHandler:0];
        }];
    }];
}
- (void)userContentController:(WKUserContentController *)controller didReceiveScriptMessage:(WKScriptMessage *)message replyHandler:(void (^)(id,NSString *))reply {
    if (!message.frameInfo.mainFrame || !message.frameInfo.request.URL.fileURL) {
        reply(0,@"Invalid origin"); return;
    }
    NSArray *a = message.body;
    NSString *op = a[0];
    if ([op isEqualToString:@"post"]) { post(a[1],reply); return; }
    if ([op isEqualToString:@"layer"]) {
        NSString *path = a[1];
        if (([path hasPrefix:@"geo/"] || [path hasPrefix:@"borders/"]) && [path hasSuffix:@".json"] && ![path containsString:@".."]) {
            NSString *file = [[[[NSBundle mainBundle] resourcePath] stringByAppendingPathComponent:@"www"] stringByAppendingPathComponent:path];
            NSString *json = [NSString stringWithContentsOfFile:file encoding:4 error:0];
            reply(json,json ? 0 : @"Missing layer"); return;
        }
        reply(0,@"Invalid layer"); return;
    }
    if ([op isEqualToString:@"monitor"]) {
        if ([a[1] boolValue]) {
            [gps requestWhenInUseAuthorization];
            [gps startUpdatingLocation];
        } else [gps stopUpdatingLocation];
    }
    if ([op isEqualToString:@"steps"]) [self count:[a[1] boolValue]];
    if ([op isEqualToString:@"hider"]) {
        watch = [a[1] length] ? a : 0;
        checked = [NSDate date].timeIntervalSince1970;
        gps.allowsBackgroundLocationUpdates = watch != 0;
    }
    reply(@"ok",0);
}
- (void)locationManager:(CLLocationManager *)manager didUpdateLocations:(NSArray *)locations {
    CLLocation *p = locations.lastObject;
    double now = [NSDate date].timeIntervalSince1970;
    if (p.horizontalAccuracy < 0 || now-p.timestamp.timeIntervalSince1970 > 15) return;
    double lat = p.coordinate.latitude, lng = p.coordinate.longitude, acc = p.horizontalAccuracy;
    if ([UIApplication sharedApplication].applicationState != 2) {
        [web evaluateJavaScript:[NSString stringWithFormat:@"window.fix?.(%f,%f,%f)",lat,lng,acc] completionHandler:0];
    } else if (watch && now-checked > 45) {
        gps.allowsBackgroundLocationUpdates = NO;
    } else if (watch && now-sent >= 10) {
        sent = now;
        NSArray *round = watch;
        NSString *body = [NSString stringWithFormat:@"{\"op\":\"sync\",\"watch\":true,\"code\":\"%@\",\"key\":\"%@\",\"turn\":%ld,\"fix\":{\"lat\":%f,\"lng\":%f,\"accuracy\":%f,\"turn\":%ld}}",
            round[1],round[2],[round[3] longValue],lat,lng,acc,[round[3] longValue]];
        post(body,^(NSString *json,NSString *error){
            if (round != self->watch || error) return;
            NSDictionary *state = [NSJSONSerialization JSONObjectWithData:[json dataUsingEncoding:4] options:0 error:0];
            if ([state[@"active"] boolValue]) self->checked = now;
            else self->gps.allowsBackgroundLocationUpdates = NO;
        });
    }
}
@end
int main(int argc,char **argv) {
    @autoreleasepool { return UIApplicationMain(argc,argv,0,@"Game"); }
}
