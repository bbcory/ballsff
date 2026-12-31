/**
 * A made-up person never carries a famous real name. Every place that builds a name from lists asks here.
 * Only WHICH name comes out changes: the dice are thrown exactly as before, so a seed gives the same people; a name on the
 * list moves on to the next surname in the list.
 */

/** Sports first (living and dead), then coaches and public figures. One name each, between commas. */
const FAMOUS = `
Tom Brady, Peyton Manning, Eli Manning, Archie Manning, Arch Manning, Patrick Mahomes, Joe Montana, Jerry Rice, Jim Brown, Walter Payton, Barry Sanders, Deion Sanders, Shedeur Sanders, Emmitt Smith, Lawrence Taylor, Reggie White, Johnny Unitas, Dan Marino, John Elway, Brett Favre, Aaron Rodgers, Drew Brees, Joe Namath, Terry Bradshaw, Troy Aikman, Steve Young, Roger Staubach, Bart Starr, Fran Tarkenton, Randy Moss, Terrell Owens, Calvin Johnson, Larry Fitzgerald, Marvin Harrison, Cris Carter, Michael Irvin, Tony Gonzalez, Rob Gronkowski, Travis Kelce, Jason Kelce, Ray Lewis, Ed Reed, Troy Polamalu, Junior Seau, Dick Butkus, Mike Singletary, Ronnie Lott, Rod Woodson, Charles Woodson, Darrell Green, Bruce Smith, Deacon Jones, Joe Greene, Aaron Donald, Von Miller, Myles Garrett, Josh Allen, Lamar Jackson, Joe Burrow, Justin Herbert, Jalen Hurts, Dak Prescott, Russell Wilson, Michael Vick, Cam Newton, Tony Romo, Kurt Warner, Ben Roethlisberger, Philip Rivers, Andrew Luck, Colin Kaepernick, Tim Tebow, Johnny Manziel, Vince Young, Reggie Bush, Adrian Peterson, Derrick Henry, Christian McCaffrey, Saquon Barkley, Marshawn Lynch, Marshall Faulk, Curtis Martin, Franco Harris, Earl Campbell, Gale Sayers, Eric Dickerson, Tony Dorsett, O.J. Simpson, Bo Jackson, Herschel Walker, Jim Thorpe, Red Grange, Odell Beckham, Justin Jefferson, Tyreek Hill, Davante Adams, Antonio Brown, Julio Jones, Aaron Hernandez, Ray Rice, Pat Tillman, Damar Hamlin, Caleb Williams, Jayden Daniels, Drake Maye, Bo Nix, Trevor Lawrence, Justin Fields, Brock Purdy, Baker Mayfield, Kyler Murray, Tua Tagovailoa, Travis Hunter, Cooper Kupp, Cooper Manning, Devin Booker, Devin Singletary, Jalen Ramsey, Brandon Ingram, Miles Sanders, Tyler Boyd, Cole Beasley, Calvin Ridley, Jordan Addison, Garrett Wilson, Garrett Whitlock, Rashad Jennings, Maxwell Hairston, Evan Mathis, Justin Steele, Brandon Banks, Carter Bryant,
Michael Jordan, LeBron James, Kobe Bryant, Magic Johnson, Larry Bird, Wilt Chamberlain, Bill Russell, Kareem Abdul-Jabbar, Shaquille O'Neal, Tim Duncan, Stephen Curry, Seth Curry, Dell Curry, Kevin Durant, Giannis Antetokounmpo, Nikola Jokic, Luka Doncic, Kevin Garnett, Allen Iverson, Dwyane Wade, Charles Barkley, Karl Malone, Moses Malone, John Stockton, Oscar Robertson, Jerry West, Julius Erving, Hakeem Olajuwon, David Robinson, Patrick Ewing, Scottie Pippen, Dennis Rodman, Isiah Thomas, Dominique Wilkins, Clyde Drexler, Reggie Miller, Ray Allen, Paul Pierce, Dirk Nowitzki, Steve Nash, Jason Kidd, Chris Paul, James Harden, Russell Westbrook, Kyrie Irving, Kawhi Leonard, Anthony Davis, Joel Embiid, Victor Wembanyama, Jayson Tatum, Jaylen Brown, Damian Lillard, Carmelo Anthony, Vince Carter, Tracy McGrady, Yao Ming, Manute Bol, Muggsy Bogues, Spud Webb, Pete Maravich, Elgin Baylor, Bob Cousy, George Mikan, Willis Reed, Walt Frazier, Bill Walton, Len Bias, Drazen Petrovic, Zion Williamson, Ja Morant, Trae Young, Devin Vassell, Cooper Flagg, Derrick Rose, Blake Griffin, Dwight Howard, Chris Bosh, Klay Thompson, Draymond Green, Jimmy Butler, Paul George, Sue Bird, Diana Taurasi, Caitlin Clark, Angel Reese, Lisa Leslie, Candace Parker, Brittney Griner,
Babe Ruth, Lou Gehrig, Joe DiMaggio, Ted Williams, Mickey Mantle, Willie Mays, Hank Aaron, Jackie Robinson, Roberto Clemente, Sandy Koufax, Cy Young, Ty Cobb, Stan Musial, Yogi Berra, Nolan Ryan, Pete Rose, Barry Bonds, Mark McGwire, Sammy Sosa, Ken Griffey, Derek Jeter, Alex Rodriguez, Mariano Rivera, Shohei Ohtani, Aaron Judge, Mike Trout, Bryce Harper, Randy Johnson, Greg Maddux, Roger Clemens, Pedro Martinez, Cal Ripken, Tony Gwynn, David Ortiz, Albert Pujols, Ichiro Suzuki, Satchel Paige, Josh Gibson, Honus Wagner,
Wayne Gretzky, Mario Lemieux, Bobby Orr, Gordie Howe, Sidney Crosby, Alex Ovechkin, Connor McDavid, Jaromir Jagr, Mark Messier, Patrick Roy, Martin Brodeur, Maurice Richard, Auston Matthews, Nathan MacKinnon,
Muhammad Ali, Mike Tyson, Floyd Mayweather, Joe Louis, Joe Frazier, George Foreman, Sugar Ray Leonard, Rocky Marciano, Evander Holyfield, Manny Pacquiao, Conor McGregor, Ronda Rousey, Tiger Woods, Jack Nicklaus, Arnold Palmer, Serena Williams, Venus Williams, Roger Federer, Rafael Nadal, Novak Djokovic, Andre Agassi, Pete Sampras, John McEnroe, Billie Jean King, Martina Navratilova, Lionel Messi, Cristiano Ronaldo, David Beckham, Diego Maradona, Mia Hamm, Megan Rapinoe, Alex Morgan, Usain Bolt, Carl Lewis, Jesse Owens, Michael Phelps, Simone Biles, Lance Armstrong, Tony Hawk, Shaun White, Dale Earnhardt, Jeff Gordon, Richard Petty, Lewis Hamilton, Michael Schumacher, Secretariat,
Vince Lombardi, Bill Belichick, Andy Reid, Don Shula, Tom Landry, Bill Walsh, John Madden, Mike Ditka, Tony Dungy, Mike Tomlin, Sean McVay, Kyle Shanahan, Mike Shanahan, Pete Carroll, Jim Harbaugh, John Harbaugh, Nick Saban, Bear Bryant, Joe Paterno, Urban Meyer, Dabo Swinney, Kirby Smart, Lane Kiffin, Phil Jackson, Gregg Popovich, Pat Riley, Red Auerbach, Steve Kerr, Mike Krzyzewski, John Wooden, Dean Smith, Bobby Knight, Rick Pitino, Geno Auriemma, Pat Summitt, Joe Torre, Tony La Russa, Scotty Bowman,
Donald Trump, Joe Biden, Barack Obama, George Bush, Bill Clinton, Hillary Clinton, Ronald Reagan, Jimmy Carter, Richard Nixon, John Kennedy, Abraham Lincoln, George Washington, Martin Luther King, Elon Musk, Bill Gates, Steve Jobs, Jeff Bezos, Mark Zuckerberg, Michael Jackson, Elvis Presley, Taylor Swift, Travis Scott, Kanye West, Justin Bieber, Michael Bolton, Tom Cruise, Tom Hanks, Brad Pitt, Will Smith, Chris Rock, Denzel Washington, Morgan Freeman, Keanu Reeves, Dwayne Johnson, John Cena, Hulk Hogan, Steve Austin, Ryan Reynolds, Ryan Gosling, Drake Bell, Jason Momoa, Kevin Hart, Oprah Winfrey, Jeffrey Epstein, Charles Manson, Ted Bundy, Adolf Hitler
`;

const key = (n: string) => n.toLowerCase().replace(/[.']/g, "").replace(/\s+(jr|sr|ii|iii|iv|v)$/, "").trim();
const SET = new Set(FAMOUS.split(",").map(key));

export const isFamous = (n: string): boolean => SET.has(key(n));

/**
 * `first last`, or if that is somebody famous, `first` with the next surname in the list that is neither famous nor taken.
 * A name already `taken` comes back as it is, so the caller's own "throw again" goes on as before.
 */
export function clearName(first: string, last: string, lasts: readonly string[], taken?: (n: string) => boolean): string {
  const n = `${first} ${last}`;
  if (!isFamous(n) || taken?.(n)) return n;
  const at = lasts.indexOf(last);
  for (let k = 1; k <= lasts.length; k++) {
    const m = `${first} ${lasts[(at + k) % lasts.length]}`;
    if (!isFamous(m) && !taken?.(m)) return m;
  }
  return n;
}

/** One first and one surname thrown from the lists, in that order, and cleared. */
export function pickName(rng: { pick<T>(xs: readonly T[]): T }, firsts: readonly string[], lasts: readonly string[], taken?: (n: string) => boolean): string {
  const first = rng.pick(firsts);
  return clearName(first, rng.pick(lasts), lasts, taken);
}
