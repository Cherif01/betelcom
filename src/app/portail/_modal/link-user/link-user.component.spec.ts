import { ComponentFixture, TestBed } from '@angular/core/testing';

import { LinkUserComponent } from './link-user.component';

describe('LinkUserComponent', () => {
  let component: LinkUserComponent;
  let fixture: ComponentFixture<LinkUserComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LinkUserComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(LinkUserComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
